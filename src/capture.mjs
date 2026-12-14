// 鏡頭拍攝與 MediaPipe 懶載入：只在使用者按下按鈕時才開鏡頭或下載模型，所有檔案皆來自本站 assets/。
// 照片以 blob: URL 留在瀏覽器記憶體，絕不上傳。
import { clearMeasure } from "./ui.mjs";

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

export async function runMeasure(state, domain, render) {
  const photo = state.userPhoto?.[domain];
  if (!photo) return;
  clearMeasure(state, domain);
  const job = { status: "loading", source: photo };
  state.measure[domain] = job;
  render();
  const stale = () => state.measure?.[domain] !== job;
  try {
    const [landmarker, canvas] = await Promise.all([getLandmarker(domain), normalizePhoto(photo)]);
    if (stale()) return;
    const result = landmarker.detect(canvas);
    const landmarks = domain === "face" ? result.faceLandmarks?.[0] : result.landmarks?.[0];
    if (!landmarks?.length) {
      Object.assign(job, { status: "error", message: domain === "face"
        ? "未偵測到臉部。請換一張正面、光線均勻、五官清楚的照片再試。"
        : "未偵測到手掌。請拍攝掌心朝上、五指併攏微張、整隻手入鏡的照片再試。" });
    } else {
      Object.assign(job, {
        status: "done",
        photo: await canvasToBlobUrl(canvas),
        width: canvas.width,
        height: canvas.height,
        landmarks: landmarks.map(({ x, y }) => [x, y]),
        label: result.handedness?.[0]?.[0]?.categoryName,
      });
    }
  } catch (error) {
    if (stale()) return;
    Object.assign(job, { status: "error", message: friendlyLoadError(error) });
  }
  if (!stale()) render();
}

// ───────────────────────── 鏡頭拍攝 ─────────────────────────

const faceGuide = `<svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
  <ellipse cx="150" cy="200" rx="92" ry="128"/>
  <path d="M70 178 H230" stroke-dasharray="6 6"/>
  <text x="150" y="360">臉部置於框內 · 雙眼對齊虛線</text>
</svg>`;
// 右手掌心朝鏡頭時，拇指在畫面右側
const palmGuide = `<svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
  <path d="M110 370 L106 300 Q86 270 92 240 L80 120 Q78 100 94 98 Q108 97 112 116 L122 200 L120 74 Q120 54 138 54 Q154 54 156 74 L160 196 L170 82 Q172 64 188 66 Q203 68 202 88 L198 204 L214 128 Q219 110 234 114 Q247 119 244 138 L232 236 Q250 222 270 205 Q284 194 292 206 Q298 218 284 232 L236 296 L222 370"/>
  <text x="150" y="392">右手掌心朝上 · 五指併攏微張</text>
</svg>`;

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
  const { root, domain, onPhoto } = camera;
  const video = root.querySelector("video");
  if (!video.videoWidth) return;
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext("2d").drawImage(video, 0, 0);
  stopStream(); // 擷取完立即關閉鏡頭、釋放硬體
  const url = await canvasToBlobUrl(canvas);
  closeCamera();
  onPhoto(domain, url);
}

/** 開啟鏡頭 modal。onPhoto(domain, blobUrl) 在拍照後呼叫 */
export function openCamera(domain, { onPhoto, opener }) {
  closeCamera();
  const root = document.createElement("div");
  root.className = "xf-cam";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", domain === "face" ? "鏡頭拍攝正面照" : "鏡頭拍攝右手掌心");
  root.innerHTML = `<div class="xf-cam-box">
    <div class="xf-lightbox-bar"><strong>${domain === "face" ? "🎥 拍攝正面照" : "🎥 拍攝右手掌心"}</strong>
      <button type="button" class="xf-mini-btn" data-cam-close>關閉 (Esc)</button></div>
    <div class="xf-cam-stage"><video playsinline muted autoplay></video>
      <div class="xf-cam-guide">${domain === "face" ? faceGuide : palmGuide}</div></div>
    <p class="xf-cam-status" role="status"></p>
    <div class="xf-cam-actions">
      <button type="button" data-cam-flip>🔄 切換前後鏡頭</button>
      <button type="button" class="xf-cam-shoot" data-cam-shoot disabled>📸 拍照</button>
      <button type="button" class="xf-cam-upload" data-cam-upload>📷 改用上傳本機照片</button>
    </div></div>`;
  document.body.append(root);
  camera = {
    root, domain, onPhoto, opener,
    facing: domain === "face" ? "user" : "environment",
    onKey: (event) => { if (event.key === "Escape") closeCamera(); },
  };
  document.addEventListener("keydown", camera.onKey);
  root.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (event.target === root || button?.hasAttribute("data-cam-close")) closeCamera();
    else if (button?.hasAttribute("data-cam-flip")) {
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
