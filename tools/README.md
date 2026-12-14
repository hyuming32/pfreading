# 圖鑑對齊工具

真人底圖上的圖鑑線條（輪廓、五官、三停、宮位、痣位、掌紋、掌丘）依每張底圖量測產生，存在
`src/face-geometry.json` 與 `src/palm-geometry.json`。「線條示意」與本機照片沿用 `src/ui.mjs` 內的預設線稿。

- 面相：`face-landmarks.json` 是 MediaPipe Face Landmarker（478 點）在 `assets/face/*.webp` 上的結果；
  `python3 tools/gen_face_geometry.py tools/face-landmarks.json` 會再掃描像素找出髮際與耳朵，輸出對齊幾何。
- 手相：`python3 tools/gen_palm_geometry.py` 從背景分離出手掌輪廓；掌紋與掌丘座標是在每張照片的高對比放大圖上人工描出，寫在腳本裡。

更換底圖或調整 `faceAtlasPresets` / `palmAtlasPresets` 的 x、y、w、h 後，需重新產生並 `npm run build`。

## 本機照片自動對齊
`src/align-templates.json` 是「✨ 自動對齊」的範本點位：男相 38 歲（`face-landmarks.json`）與男手 38 歲（`palm-landmarks.json`）的 MediaPipe 點位，
依底圖擺放換算成圖鑑座標。對齊時把使用者照片旋轉、縮放、平移（手相必要時左右翻轉）貼合範本，圖鑑線條就改用這兩張底圖的對齊幾何。
更換範本底圖或擺放後執行 `node tools/gen-align-templates.mjs`。
