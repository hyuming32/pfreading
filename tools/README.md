# 圖鑑對齊工具

真人底圖上的圖鑑線條（輪廓、五官、三停、宮位、痣位、掌紋、掌丘）依每張底圖量測產生，存在
`src/face-geometry.json` 與 `src/palm-geometry.json`。「線條示意」與本機照片沿用 `src/ui.mjs` 內的預設線稿。

- 面相：`face-landmarks.json` 是 MediaPipe Face Landmarker（478 點）在 `assets/face/*.webp` 上的結果；
  `python3 tools/gen_face_geometry.py tools/face-landmarks.json` 會再掃描像素找出髮際與耳朵，輸出對齊幾何。
- 手相：`python3 tools/gen_palm_geometry.py` 從背景分離出手掌輪廓；掌紋與掌丘座標是在每張照片的高對比放大圖上人工描出，寫在腳本裡。

更換底圖或調整 `faceAtlasPresets` / `palmAtlasPresets` 的 x、y、w、h 後，需重新產生並 `npm run build`。
