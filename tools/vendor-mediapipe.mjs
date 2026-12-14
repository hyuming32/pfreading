// 將 MediaPipe Tasks Vision 的程式、wasm 與模型自託管到 assets/，網站執行時不向任何外部 CDN 請求。
// 用法：npm run vendor（需網路，只在升級 MediaPipe 版本時執行；產物已提交進倉庫）
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, copyFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const pkg = new URL("node_modules/@mediapipe/tasks-vision/", root);
const vendor = new URL("assets/vendor/mediapipe/", root);
const models = new URL("assets/models/", root);
await mkdir(vendor, { recursive: true });
await mkdir(models, { recursive: true });

// 1. 函式庫：移除內建的使用統計回報（odml.pa.googleapis.com），確保零外連
const LOG_SEND = 'flush(t,e){if(this.error)';
let bundle = await readFile(new URL("vision_bundle.mjs", pkg), "utf8");
if (!bundle.includes(LOG_SEND) || !bundle.includes("odml.pa.googleapis.com")) {
  throw new Error("找不到 MediaPipe 使用統計程式碼，版本可能已變更，請重新檢查修補點");
}
bundle = bundle.replace(LOG_SEND, 'flush(t,e){this.i=[];t?.();return;if(this.error)')
  .replace("https://odml.pa.googleapis.com/v1/log", "about:blank")
  .replace(/\n\/\/# sourceMappingURL=.*$/m, "");
await writeFile(new URL("vision_bundle.mjs", vendor), bundle);
for (const file of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) {
  await copyFile(new URL(`wasm/${file}`, pkg), new URL(file, vendor));
}
await copyFile(new URL("LICENSE", pkg), new URL("LICENSE", vendor));

// 2. 模型：固定版本並驗證雜湊
const MODELS = {
  "face_landmarker.task": ["face_landmarker/face_landmarker/float16/1/face_landmarker.task", "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff"],
  "hand_landmarker.task": ["hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task", "fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1"],
};
for (const [name, [path, sha256]] of Object.entries(MODELS)) {
  const response = await fetch(`https://storage.googleapis.com/mediapipe-models/${path}`);
  if (!response.ok) throw new Error(`${name} 下載失敗：HTTP ${response.status}`);
  const data = Buffer.from(await response.arrayBuffer());
  const digest = createHash("sha256").update(data).digest("hex");
  if (digest !== sha256) throw new Error(`${name} 雜湊不符：${digest}`);
  await writeFile(new URL(name, models), data);
}
const { version } = JSON.parse(await readFile(new URL("package.json", pkg), "utf8"));
console.log(`已自託管 @mediapipe/tasks-vision ${version} 與 ${Object.keys(MODELS).length} 個模型`);
