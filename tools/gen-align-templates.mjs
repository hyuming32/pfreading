// 產生 src/align-templates.json：「自動對齊」要把本機照片貼合到的範本點位（圖鑑 viewBox 座標）。
// 範本取自男相 38 歲與男手 38 歲真人底圖的 MediaPipe 點位，依 src/ui.mjs 的底圖擺放（x、y、w、h，slice 填滿）換算；
// 對齊後圖鑑沿用該底圖的對齊幾何（src/face-geometry.json、src/palm-geometry.json）。
// 用法：node tools/gen-align-templates.mjs
import { readFile, writeFile } from "node:fs/promises";
import { ALIGN_POINTS } from "../src/measure.mjs";

const root = new URL("../", import.meta.url);
const read = async (path) => JSON.parse(await readFile(new URL(path, root), "utf8"));
const face = (await read("tools/face-landmarks.json"))["male-38"];
const palm = (await read("tools/palm-landmarks.json"))["palm-male-38"];

function place({ size: [W, H], pts }, [x0, y0, bw, bh], ids) {
  const s = Math.max(bw / W, bh / H);
  const ox = x0 + (bw - W * s) / 2;
  const oy = y0 + (bh - H * s) / 2;
  return Object.fromEntries(ids.map((i) => [i, [+(ox + pts[i][0] * s).toFixed(2), +(oy + pts[i][1] * s).toFixed(2)]]));
}

const out = {
  face: { preset: "male38", points: place(face, [-36, 14, 432, 395], ALIGN_POINTS.face) },
  palm: { preset: "palmMale38", points: place(palm, [10, 12, 335, 502], ALIGN_POINTS.palm) },
};
await writeFile(new URL("src/align-templates.json", root), `${JSON.stringify(out)}\n`);
console.log("已產生 src/align-templates.json");
