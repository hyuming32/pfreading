// 鏡頭拍攝與 MediaPipe 懶載入：只在使用者按下按鈕時才開鏡頭或下載模型，所有檔案皆來自本站 assets/。
// 照片以 blob: URL 留在瀏覽器記憶體，絕不上傳。
import { clearMeasure, getAlignTemplatePoints, getPhotoAdjust, mirrorSvgPathX } from "./ui.mjs";
import { autoAlign } from "./measure.mjs";
import palmGeometry from "./palm-geometry.json";

const assetUrl = (path) => new URL(`assets/${path}`, document.baseURI).href;

// ───────────────────────── MediaPipe 懶載入 ─────────────────────────

let visionModule;
const landmarkers = {};

function loadVision() {
  // 以執行期組出的網址動態載入，打包工具不會把 MediaPipe 併入主程式，平常開頁不下載
  visionModule ??= import(assetUrl("vendor/mediapipe/vision_bundle.mjs")).catch((error) => {
    visionModule = undefined;
    throw error;
  });
  return visionModule;
}

function getLandmarker(domain) {
  landmarkers[domain] ??= (async () => {
    const vision = await loadVision();
    const fileset = await vision.FilesetResolver.forVisionTasks(assetUrl("vendor/mediapipe"));
    const common = { runningMode: "IMAGE" };
    if (domain === "face") {
      return vision.FaceLandmarker.createFromOptions(fileset, {
        ...common, numFaces: 1,
        baseOptions: { modelAssetPath: assetUrl("models/face_landmarker.task"), delegate: "CPU" },
      });
    }
    return vision.HandLandmarker.createFromOptions(fileset, {
      ...common, numHands: 1,
      baseOptions: { modelAssetPath: assetUrl("models/hand_landmarker.task"), delegate: "CPU" },
    });
  })().catch((error) => {
    delete landmarkers[domain];
    throw error;
  });
  return landmarkers[domain];
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("照片無法讀取"));
    img.src = src;
  });
}

const canvasToBlobUrl = (canvas) => new Promise((resolve, reject) => {
  canvas.toBlob((blob) => (blob ? resolve(URL.createObjectURL(blob)) : reject(new Error("影像轉換失敗"))), "image/jpeg", 0.92);
});

/** 把照片畫到畫布（套用 EXIF 方向、長邊縮到 1280px），量測與結果卡都使用這張畫布影像，座標才一致 */
async function normalizePhoto(src) {
  const img = await loadImage(src);
  const scale = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function friendlyLoadError(error) {
  if (location.protocol === "file:") {
    return "自動量測需要以網址開啟本工具（例如 pfreading.fun2young.com，或在專案資料夾執行 npx serve 後以 http://localhost 開啟），直接雙擊 index.html 無法載入本機模型。";
  }
  return `本機模型載入失敗：${error?.message ?? error}。請確認 assets/models 與 assets/vendor 檔案完整後重新整理。`;
}

// 同一張照片只偵測一次：量測與自動對齊共用結果
const detections = new Map();
function detect(domain, photo) {
  const key = `${domain} ${photo}`;
  if (!detections.has(key)) {
    detections.set(key, (async () => {
      const [landmarker, canvas] = await Promise.all([getLandmarker(domain), normalizePhoto(photo)]);
      const result = landmarker.detect(canvas);
      const landmarks = domain === "face" ? result.faceLandmarks?.[0] : result.landmarks?.[0];
      return {
        canvas,
        landmarks: landmarks?.map(({ x, y }) => [x, y]) ?? null,
        label: result.handedness?.[0]?.[0]?.categoryName,
      };
    })().catch((error) => {
      detections.delete(key);
      throw error;
    }));
  }
  return detections.get(key);
}

const notFound = (domain) => (domain === "face"
  ? "未偵測到臉部。請換一張正面、光線均勻、五官清楚的照片再試。"
  : "未偵測到手掌。請拍攝掌心朝上、五指併攏微張、整隻手入鏡的照片再試。");

export async function runMeasure(state, domain, render) {
  const photo = state.userPhoto?.[domain];
  if (!photo) return;
  clearMeasure(state, domain);
  const job = { status: "loading", source: photo };
  state.measure[domain] = job;
  render();
  const stale = () => state.measure?.[domain] !== job;
  try {
    const { canvas, landmarks, label } = await detect(domain, photo);
    if (stale()) return;
    if (!landmarks?.length) Object.assign(job, { status: "error", message: notFound(domain) });
    else {
      Object.assign(job, {
        status: "done", photo: await canvasToBlobUrl(canvas), width: canvas.width, height: canvas.height, landmarks, label,
      });
    }
  } catch (error) {
    if (stale()) return;
    Object.assign(job, { status: "error", message: friendlyLoadError(error) });
  }
  if (!stale()) render();
}

/** 讀取照片原始尺寸，圖鑑才能以正確長寬比擺放與變形 */
export async function ensurePhotoSize(state, domain, render) {
  const photo = state.userPhoto?.[domain];
  const adj = getPhotoAdjust(state, domain);
  if (!photo || adj.w) return;
  try {
    const img = await loadImage(photo);
    if (state.userPhoto?.[domain] !== photo) return;
    Object.assign(adj, { w: img.naturalWidth, h: img.naturalHeight });
    render();
  } catch {}
}

/** ✨ 自動對齊：偵測點位後旋轉、縮放、平移（必要時左右翻轉）貼合圖鑑範本 */
export async function runAutoAlign(state, domain, render) {
  const photo = state.userPhoto?.[domain];
  if (!photo) return;
  const adj = getPhotoAdjust(state, domain);
  const token = {};
  adj.align = { status: "loading", token };
  render();
  const stale = () => state.userPhoto?.[domain] !== photo || getPhotoAdjust(state, domain).align?.token !== token;
  try {
    const { canvas, landmarks } = await detect(domain, photo);
    if (stale()) return;
    if (!landmarks?.length) {
      adj.align = { status: "error", message: notFound(domain) };
    } else {
      if (!adj.w) Object.assign(adj, { w: canvas.width, h: canvas.height });
      // 偵測座標是正規化值，換成照片原始像素，與圖鑑中的 <image> 尺寸一致
      adj.fit = autoAlign(domain, landmarks, getAlignTemplatePoints(domain, state), { width: adj.w, height: adj.h });
      Object.assign(adj, { x: 0, y: 0, scale: 100, rot: 0, flip: false, align: null });
    }
  } catch (error) {
    if (stale()) return;
    adj.align = { status: "error", message: friendlyLoadError(error) };
  }
  render();
}

/**
 * 梯形校正：逐列水平縮放，k > 0 讓上方變寬、下方不變（修正仰拍造成的上窄下寬）。
 * 一律從原始照片重算，避免多次校正累積失真；圖鑑中的長寬不變。
 */
export async function applyKeystone(state, domain, k, render) {
  const adj = getPhotoAdjust(state, domain);
  const current = state.userPhoto?.[domain];
  if (!current) return;
  const original = adj.original ?? current;
  adj.keystone = k;
  let next = original;
  if (k) {
    const img = await loadImage(original);
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const W = Math.round(img.naturalWidth * scale);
    const H = Math.round(img.naturalHeight * scale);
    const src = document.createElement("canvas");
    src.width = W;
    src.height = H;
    src.getContext("2d").drawImage(img, 0, 0, W, H);
    const out = document.createElement("canvas");
    out.width = W;
    out.height = H;
    const ctx = out.getContext("2d");
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    const amount = k / 100;
    for (let y = 0; y < H; y++) {
      const f = 1 + amount * (1 - y / H); // 最上列放大 1+k%，最下列維持原寬
      const w = W * f;
      ctx.drawImage(src, 0, y, W, 1, (W - w) / 2, y, w, 1);
    }
    next = await canvasToBlobUrl(out);
  }
  if (state.userPhoto?.[domain] !== current) return;
  if (current !== original) {
    try { URL.revokeObjectURL(current); } catch {}
  }
  adj.original = original;
  state.userPhoto[domain] = next;
  clearMeasure(state, domain);
  const wasAligned = Boolean(adj.fit);
  adj.fit = null;
  render();
  if (wasAligned) runAutoAlign(state, domain, render);
}

// ───────────────────────── 鏡頭拍攝 ─────────────────────────

const faceGuide = `<svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
  <ellipse cx="150" cy="200" rx="92" ry="128"/>
  <path d="M70 178 H230" stroke-dasharray="6 6"/>
  <text x="150" y="360">臉部置於框內 · 雙眼對齊虛線</text>
</svg>`;
// 手掌輔助線框直接沿用圖鑑標準真人輪廓，依左右手切換（右手拇指在右、左手拇指在左）
const palmGuideRightOutline = palmGeometry.palmMale38.outline;
const palmGuideLeftOutline = mirrorSvgPathX(palmGuideRightOutline);
const palmGuide = (hand = "right") => {
  const isLeft = hand === "left";
  return `<svg viewBox="0 0 355 510" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
  <path class="xf-cam-guide-shape" d="${isLeft ? palmGuideLeftOutline : palmGuideRightOutline}"/>
  <text x="177.5" y="498">${isLeft ? "左手掌心朝鏡頭 · 拇指在左側 · 五指併攏" : "右手掌心朝鏡頭 · 拇指在右側 · 五指併攏"}</text>
</svg>`;
};

let camera;

function cameraError(error) {
  if (!window.isSecureContext) return "鏡頭需要在 HTTPS 或 localhost 網址下使用。";
  if (!navigator.mediaDevices?.getUserMedia) return "此瀏覽器不支援開啟鏡頭。";
  if (error?.name === "NotAllowedError" || error?.name === "SecurityError") return "鏡頭權限被拒絕，可在瀏覽器網址列的權限設定中重新允許。";
  if (error?.name === "NotFoundError" || error?.name === "OverconstrainedError") return "找不到可用的鏡頭。";
  if (error?.name === "NotReadableError") return "鏡頭正被其他程式使用中。";
  return `鏡頭無法開啟（${error?.name ?? error}）。`;
}

function stopStream() {
  camera?.stream?.getTracks().forEach((track) => track.stop());
  if (camera) camera.stream = null;
}

export function closeCamera() {
  if (!camera) return;
  stopStream();
  camera.root.remove();
  document.removeEventListener("keydown", camera.onKey);
  const { opener } = camera;
  camera = null;
  opener?.focus?.({ preventScroll: true });
}

async function startStream() {
  stopStream();
  const { root, facing } = camera;
  const video = root.querySelector("video");
  const status = root.querySelector(".xf-cam-status");
  root.querySelector(".xf-cam-stage").classList.toggle("xf-cam-mirror", facing === "user");
  root.querySelector("[data-cam-shoot]").disabled = true;
  status.textContent = "正在開啟鏡頭…";
  try {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1440 } },
    });
    if (!camera || camera.root !== root) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    camera.stream = stream;
    video.srcObject = stream;
    await video.play().catch(() => {});
    status.textContent = "對齊輔助框後按「拍照」。畫面只在本機處理。";
    root.querySelector("[data-cam-shoot]").disabled = false;
  } catch (error) {
    if (!camera || camera.root !== root) return;
    root.classList.add("xf-cam-failed");
    status.textContent = `${cameraError(error)}可改用「上傳本機照片」。`;
  }
}

async function shoot() {
  const { root, domain, hand, onPhoto } = camera;
  const video = root.querySelector("video");
  if (!video.videoWidth) return;
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext("2d").drawImage(video, 0, 0);
  stopStream(); // 擷取完立即關閉鏡頭、釋放硬體
  const url = await canvasToBlobUrl(canvas);
  closeCamera();
  onPhoto(domain, url, { hand });
}

function updateCameraHandUI() {
  if (!camera || camera.domain !== "palm") return;
  const { root, hand } = camera;
  const label = hand === "left" ? "左手掌心" : "右手掌心";
  root.setAttribute("aria-label", `鏡頭拍攝${label}`);
  const title = root.querySelector(".xf-lightbox-bar strong");
  if (title) title.textContent = `🎥 拍攝${label}`;
  const guide = root.querySelector(".xf-cam-guide");
  if (guide) guide.innerHTML = palmGuide(hand);
  for (const btn of root.querySelectorAll("[data-cam-hand]")) {
    btn.setAttribute("aria-pressed", String(btn.dataset.camHand === hand));
  }
}

/** 開啟鏡頭 modal。onPhoto(domain, blobUrl, { hand }) 在拍照後呼叫 */
export function openCamera(domain, { hand = "right", onPhoto, opener }) {
  closeCamera();
  const initialHand = hand === "left" ? "left" : "right";
  const handLabel = initialHand === "left" ? "左手掌心" : "右手掌心";
  const root = document.createElement("div");
  root.className = "xf-cam";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", domain === "face" ? "鏡頭拍攝正面照" : `鏡頭拍攝${handLabel}`);
  const handBar = domain === "palm" ? `<div class="xf-cam-hand" role="group" aria-label="選擇拍攝左右手">
      <button type="button" class="xf-mini-btn" data-cam-hand="right" aria-pressed="${initialHand === "right"}">✋ 右手</button>
      <button type="button" class="xf-mini-btn" data-cam-hand="left" aria-pressed="${initialHand === "left"}">🤚 左手</button>
      <small>慣用手看後天 · 非慣用手看先天</small>
    </div>` : "";
  root.innerHTML = `<div class="xf-cam-box">
    <div class="xf-lightbox-bar"><strong>${domain === "face" ? "🎥 拍攝正面照" : `🎥 拍攝${handLabel}`}</strong>
      <button type="button" class="xf-mini-btn" data-cam-close>關閉 (Esc)</button></div>
    ${handBar}
    <div class="xf-cam-stage"><video playsinline muted autoplay></video>
      <div class="xf-cam-guide">${domain === "face" ? faceGuide : palmGuide(initialHand)}</div></div>
    <p class="xf-cam-status" role="status"></p>
    <div class="xf-cam-actions">
      <button type="button" data-cam-flip>🔄 切換前後鏡頭</button>
      <button type="button" class="xf-cam-shoot" data-cam-shoot disabled>📸 拍照</button>
      <button type="button" class="xf-cam-upload" data-cam-upload>📷 改用上傳本機照片</button>
    </div></div>`;
  document.body.append(root);
  camera = {
    root, domain, hand: initialHand, onPhoto, opener,
    facing: domain === "face" ? "user" : "environment",
    onKey: (event) => { if (event.key === "Escape") closeCamera(); },
  };
  document.addEventListener("keydown", camera.onKey);
  root.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (event.target === root || button?.hasAttribute("data-cam-close")) closeCamera();
    else if (button?.hasAttribute("data-cam-hand")) {
      const next = button.dataset.camHand === "left" ? "left" : "right";
      if (camera.hand !== next) {
        camera.hand = next;
        updateCameraHandUI();
      }
    } else if (button?.hasAttribute("data-cam-flip")) {
      camera.facing = camera.facing === "user" ? "environment" : "user";
      root.classList.remove("xf-cam-failed");
      startStream();
    } else if (button?.hasAttribute("data-cam-shoot")) shoot();
    else if (button?.hasAttribute("data-cam-upload")) {
      closeCamera();
      document.querySelector("input[data-xf-upload]")?.click();
    }
  });
  root.querySelector("[data-cam-shoot]").focus();
  startStream();
}
