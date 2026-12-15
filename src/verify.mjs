import assert from "node:assert/strict";
import {
  DISCLAIMER, KB, NOVICE_RATINGS, NOVICE_TOPICS, TOPIC_NAMES,
  buildNoviceReport, getNoviceQuestions, listParts, partsByRegion, readFeatures,
} from "./engine.mjs";
import { esc, getAlignTemplatePoints, getPalmHand, renderXiangfa, xiangfaState } from "./ui.mjs";
import faceGeometry from "./face-geometry.json";
import palmGeometry from "./palm-geometry.json";

const tones = ["good", "neutral", "caution"];
const validId = (value) => typeof value === "string" && /^[a-z][a-z0-9-]*$/.test(value);
const text = (value) => typeof value === "string" && value.trim().length > 0;
const unique = (values) => assert.equal(new Set(values).size, values.length);
const statistics = [];
for (const [domain, minParts, minOptions] of [["palm", 20, 110], ["face", 25, 120]]) {
  const kb = KB[domain];
  assert.equal(kb.domain, domain);
  assert.ok(text(kb.title) && text(kb.school));
  assert.ok(Array.isArray(kb.notes) && kb.notes.length && kb.notes.every(text));
  assert.ok(Array.isArray(kb.groups) && kb.groups.length);
  unique(kb.groups.map(({ id }) => id));

  const state = { ...xiangfaState, domain };
  const emptyHtml = renderXiangfa(state);
  assert.ok(emptyHtml.includes(DISCLAIMER));
  assert.ok(emptyHtml.includes("請選擇至少一項"));
  const svg = emptyHtml.match(/<svg[\s\S]*?<\/svg>/)?.[0];
  assert.ok(svg);

  for (const group of kb.groups) {
    assert.ok(validId(group.id) && text(group.name) && text(group.intro));
    assert.ok(Array.isArray(group.parts) && group.parts.length);
  }

  const parts = listParts(domain);
  const nav = emptyHtml.match(/<nav class="xf-nav"[\s\S]*?<\/nav>/)?.[0];
  assert.ok(nav);
  for (const part of parts) assert.ok(nav.includes(`>${esc(part.name)}</button>`));

  const detailCard = (html) => html.match(/<section class="xf-detail" id="xf-detail"[\s\S]*?<\/section>/)?.[0];
  const legends = (detail) => [...detail.matchAll(/<legend>(.*?)<\/legend>/g)].map(([, name]) => name);
  const expectedLegends = (region) => partsByRegion(domain, region).map(({ name }) => esc(name));
  const defaultDetail = detailCard(emptyHtml);
  assert.ok(defaultDetail);
  assert.deepEqual(legends(defaultDetail), expectedLegends(parts[0].region));

  const region = domain === "palm" ? "head" : "mole-forehead";
  const [part] = partsByRegion(domain, region);
  const [option] = part.options;
  const focus = domain === "face" ? "mole-forehead-hairline" : region;
  const focused = { ...state, focus, partRegion: region };
  const focusedDetail = detailCard(renderXiangfa(focused));
  assert.ok(focusedDetail);
  assert.deepEqual(legends(focusedDetail), expectedLegends(region));
  const locator = focusedDetail.match(/<div class="xf-locator" aria-hidden="true">([\s\S]*?)<\/div>/)?.[1];
  assert.ok(locator?.includes('class="xf-loc-on"'));
  assert.doesNotMatch(locator, /role="button"|tabindex|data-xf-region/);
  if (domain === "face") {
    assert.match(focusedDetail, /data-xf-spot="true">\s*<input[^>]*value="hairline"/);
  }

  const chosenHtml = renderXiangfa({ ...focused, [domain]: { [part.id]: option.id } });
  const explain = detailCard(chosenHtml).match(/<div class="xf-explain">([\s\S]*?)<\/div>/)?.[1];
  assert.ok(explain?.includes(esc(option.reading)));
  const chosenAtlas = chosenHtml.match(/<svg[\s\S]*?<\/svg>/)?.[0];
  const marked = [...chosenAtlas.matchAll(/<g [^>]*>/g)].some(([tag]) =>
    tag.includes(`data-xf-region="${region}"`) && tag.includes('data-xf-done="true"'));
  assert.ok(marked);
  assert.ok(parts.length >= minParts);
  unique([...kb.groups.map(({ id }) => id), ...parts.map(({ id }) => id)]);
  const selections = {};
  let options = 0;
  for (const part of parts) {
    assert.ok(validId(part.id) && text(part.name) && text(part.where) && validId(part.region));
    assert.ok(svg.includes(`data-xf-region="${part.region}"`), `缺少圖鑑區塊 ${part.region}`);
    assert.ok(partsByRegion(domain, part.region).some(({ id }) => id === part.id));
    assert.ok(["one", "many"].includes(part.select));
    if (part.refs !== undefined) {
      assert.ok(Array.isArray(part.refs) && part.refs.length > 0, `${domain}/${part.id} refs 格式錯誤`);
      for (const ref of part.refs) {
        assert.ok(text(ref.src) && ref.src.startsWith(`assets/${domain}/`) && /\.(webp|svg)$/.test(ref.src), `${domain}/${part.id} 圖片路徑錯誤`);
        const hasAb = text(ref.a) && text(ref.b);
        const hasItems = Array.isArray(ref.items) && ref.items.length >= 2 && ref.items.every(text);
        assert.ok(text(ref.title) && (hasAb || hasItems), `${domain}/${part.id} 圖說缺少欄位`);
      }
    }
    assert.ok(Array.isArray(part.options) && part.options.length >= 4);
    unique(part.options.map(({ id }) => id));
    for (const option of part.options) {
      const message = `${domain}/${part.id}/${option.id}`;
      assert.ok(validId(option.id) && text(option.label), message);
      assert.ok(tones.includes(option.tone), message);
      assert.ok(Array.isArray(option.topics) && option.topics.length &&
        option.topics.every((topic) => Object.hasOwn(TOPIC_NAMES, topic)), message);
      unique(option.topics);
      assert.ok(text(option.reading), message);
      const length = [...option.reading].length;
      assert.ok(length >= 25 && length <= 200, `${message} 解讀長度 ${length}`);
      options++;
    }
    selections[part.id] = part.select === "one" ? part.options[0].id : part.options.map(({ id }) => id);
  }
  assert.ok(options >= minOptions, `${domain} 僅有 ${options} 個選項`);

  const filledHtml = renderXiangfa({ ...state, [domain]: selections });
  assert.ok(filledHtml.includes(DISCLAIMER));
  assert.ok(filledHtml.includes(esc(parts[0].options[0].reading)));
  assert.ok(filledHtml.includes("依主題彙整"));
  assert.deepEqual(readFeatures(domain, selections).missing, []);
  assert.deepEqual(readFeatures(domain, {}).missing, parts.map(({ name }) => name));
  statistics.push(`${kb.title} ${parts.length} 個部位、${options} 個選項`);
}

// ───────────────────────── src/measure.mjs 純函式量測 ─────────────────────────
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { handleXiangfaClick, photoTransform } from "./ui.mjs";
import alignTemplates from "./align-templates.json";
import faceGeometryForAlign from "./face-geometry.json";
import { measureFace, measureHand, facePose, thirdsFromLines, handSide, toPixels, THRESHOLDS, autoAlign, ALIGN_POINTS, MAX_STRETCH } from "./measure.mjs";

// 合成 478 點臉部座標：只設定量測會用到的點，其餘點放在臉中央
function synthFace({ browGap = 40, lidGap = 22, cornerLift = 0, top = 106.6, mid = 260, chin = 350, nose = 160 } = {}) {
  const pts = Array.from({ length: 478 }, () => [160, 250]);
  const set = (i, x, y) => { pts[i] = [x, y]; };
  set(33, 100, 200); set(133, 140, 200); set(159, 120, 192); set(145, 120, 208);
  set(263, 220, 200); set(362, 180, 200); set(386, 200, 192); set(374, 200, 208);
  set(55, 160 - browGap / 2, 170); set(285, 160 + browGap / 2, 170);
  for (const i of [52, 65]) set(i, 120, 192 - lidGap);
  for (const i of [282, 295]) set(i, 200, 192 - lidGap);
  set(10, 160, top); set(9, 160, 170); set(2, 160, mid); set(152, 160, chin);
  set(1, nose, 240); set(234, 60, 220); set(454, 260, 220);
  set(61, 130, 300 - cornerLift); set(291, 190, 300 - cornerLift); set(13, 160, 298); set(14, 160, 302);
  return pts;
}
const rotatePts = (pts, deg, [cx, cy] = [160, 200]) => {
  const a = (deg * Math.PI) / 180;
  return pts.map(([x, y]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]);
};
const optionExists = (domain, partId, optionId) =>
  listParts(domain).find(({ id }) => id === partId)?.options.some(({ id }) => id === optionId);

// 1. 三停比例：均等、上／中／下停最長，以及髮際線手動微調
{
  const even = measureFace(synthFace(), { hairlineY: 80 });
  assert.deepEqual([even.thirds.upper, even.thirds.middle, even.thirds.lower], [33.3, 33.3, 33.3]);
  assert.equal(even.thirds.optionId, "thirds-ratio-1");
  assert.equal(measureFace(synthFace(), { hairlineY: 40 }).thirds.optionId, "thirds-ratio-2");
  assert.equal(measureFace(synthFace({ mid: 290, chin: 360 }), { hairlineY: 80 }).thirds.optionId, "thirds-ratio-3");
  assert.equal(measureFace(synthFace({ chin: 400 }), { hairlineY: 80 }).thirds.optionId, "thirds-ratio-4");
  // ±4 個百分點內仍算均等
  assert.equal(thirdsFromLines({ y0: 0, y1: 35, y2: 66, y3: 100 }).optionId, "thirds-ratio-1");
  assert.equal(thirdsFromLines({ y0: 0, y1: 30, y2: 68, y3: 100 }).optionId, "thirds-ratio-3");
  const sum = ({ upper, middle, lower }) => upper + middle + lower;
  assert.ok(Math.abs(sum(measureFace(synthFace({ chin: 371 })).thirds) - 100) < 0.2);
  // 未微調時以額頂點往上推估髮際
  const auto = measureFace(synthFace());
  assert.ok(Math.abs(auto.thirds.y0 - (106.6 - (170 - 106.6) * THRESHOLDS.hairlineLift)) < 1e-6);
}

// 2. 印堂寬度、田宅寬窄、口角朝向
assert.equal(measureFace(synthFace()).browGap.optionId, "life-palace-2");
assert.equal(measureFace(synthFace({ browGap: 28 })).browGap.optionId, "life-palace-3");
assert.equal(measureFace(synthFace({ browGap: 52 })).browGap.optionId, "life-palace-1");
assert.equal(measureFace(synthFace()).lidBrow.optionId, "property-palace-2");
assert.equal(measureFace(synthFace({ lidGap: 12 })).lidBrow.optionId, "property-palace-3");
assert.equal(measureFace(synthFace({ lidGap: 34 })).lidBrow.optionId, "property-palace-1");
assert.equal(measureFace(synthFace()).mouth.direction, "flat");
assert.equal(measureFace(synthFace()).mouth.optionId, null);
assert.equal(measureFace(synthFace({ cornerLift: 6 })).mouth.optionId, "mouth-form-5");
assert.equal(measureFace(synthFace({ cornerLift: -6 })).mouth.optionId, "mouth-form-6");
assert.ok(measureFace(synthFace()).suggestions.find(({ partId }) => partId === "mouth-form").note.includes("平直適中"));

// 3. 姿態防呆：歪頭與側臉；歪頭時其他量測已扣除傾斜
{
  const straight = facePose(toPixels(synthFace()));
  assert.ok(straight.ok && Math.abs(straight.rollDeg) < 0.01);
  const tilted = measureFace(rotatePts(synthFace({ cornerLift: 6 }), 12), { hairlineY: undefined });
  assert.deepEqual(tilted.pose.warnings, ["roll"]);
  assert.ok(Math.abs(tilted.pose.rollDeg - 12) < 0.01);
  assert.equal(tilted.mouth.optionId, "mouth-form-5");
  assert.equal(tilted.lidBrow.optionId, "property-palace-2");
  assert.ok(facePose(toPixels(rotatePts(synthFace(), 6))).ok);
  assert.deepEqual(facePose(toPixels(synthFace({ nose: 100 }))).warnings, ["yaw"]);
  // 正規化座標＋影像尺寸與像素座標結果一致
  const norm = synthFace().map(([x, y]) => [x / 400, y / 500]);
  assert.equal(measureFace(norm, { width: 400, height: 500, hairlineY: 80 }).thirds.optionId, "thirds-ratio-1");
  assert.throws(() => measureFace([[0, 0]]));
}

// 合成 21 點右手掌心（拇指在畫面右側）：wrist 在下、手指朝上
function synthHand({ middle = 180, index = 150, ring = 160, indexBase = 205, ringBase = 205 } = {}) {
  const pts = Array.from({ length: 21 }, () => [200, 300]);
  const finger = (mcp, x, y, length) => {
    for (let k = 0; k < 4; k++) pts[mcp + k] = [x, y - (length * k) / 3];
  };
  pts[0] = [200, 400];
  for (let k = 1; k <= 4; k++) pts[k] = [260 + k * 15, 330 - k * 20];
  finger(5, 240, indexBase, index);
  finger(9, 200, 200, middle);
  finger(13, 160, ringBase, ring);
  finger(17, 125, 220, 120);
  return pts;
}

// 4. 掌指比例
assert.equal(measureHand(synthHand({ middle: 200 })).digit.optionId, "digit-ratio-1");
assert.equal(measureHand(synthHand({ middle: 176 })).digit.optionId, "digit-ratio-2");
assert.equal(measureHand(synthHand({ middle: 162 })).digit.optionId, "digit-ratio-4");
assert.equal(measureHand(synthHand({ middle: 140 })).digit.optionId, "digit-ratio-3");
assert.equal(measureHand(synthHand({ middle: 184 })).digit.ratio, 0.92);

// 5. 食指與無名指（2D:4D）
assert.equal(measureHand(synthHand({ index: 165, ring: 150 })).indexRing.optionId, "index-ring-1");
assert.equal(measureHand(synthHand({ index: 150, ring: 165 })).indexRing.optionId, "index-ring-3");
assert.equal(measureHand(synthHand({ index: 155, ring: 157 })).indexRing.optionId, "index-ring-2");
assert.equal(measureHand(synthHand({ index: 155, ring: 157, indexBase: 225, ringBase: 200 })).indexRing.optionId, "index-ring-4");

// 6. 左右手
assert.deepEqual(handSide(toPixels(synthHand())), { side: "right", source: "geometry" });
assert.equal(handSide(toPixels(synthHand().map(([x, y]) => [400 - x, y]))).side, "left");
assert.equal(measureHand(synthHand(), { label: "Left" }).hand.side, "left");
assert.equal(measureHand(synthHand(), { label: "Right" }).hand.side, "right");
assert.throws(() => measureHand([]));

// 7. 所有可能回傳的 option.id 都存在於知識庫
{
  const faceCases = [
    measureFace(synthFace(), { hairlineY: 80 }), measureFace(synthFace(), { hairlineY: 40 }),
    measureFace(synthFace({ mid: 290, chin: 360, browGap: 28, lidGap: 12, cornerLift: 6 }), { hairlineY: 80 }),
    measureFace(synthFace({ chin: 400, browGap: 52, lidGap: 34, cornerLift: -6 }), { hairlineY: 80 }),
  ];
  const handCases = [200, 176, 162, 140].map((middle) => measureHand(synthHand({ middle })))
    .concat([[165, 150], [150, 165], [155, 157]].map(([index, ring]) => measureHand(synthHand({ index, ring }))))
    .concat(measureHand(synthHand({ index: 155, ring: 157, indexBase: 225, ringBase: 200 })));
  const seen = new Set();
  for (const [domain, cases] of [["face", faceCases], ["palm", handCases]]) {
    for (const { suggestions } of cases) {
      for (const { partId, optionId } of suggestions) {
        if (optionId === null) continue;
        assert.ok(optionExists(domain, partId, optionId), `${domain}/${partId}/${optionId} 不存在`);
        seen.add(optionId);
      }
    }
  }
  for (const id of ["thirds-ratio-1", "thirds-ratio-2", "thirds-ratio-3", "thirds-ratio-4", "life-palace-1", "life-palace-2",
    "life-palace-3", "property-palace-1", "property-palace-2", "property-palace-3", "mouth-form-5", "mouth-form-6",
    "digit-ratio-1", "digit-ratio-2", "digit-ratio-3", "digit-ratio-4", "index-ring-1", "index-ring-2", "index-ring-3", "index-ring-4"]) {
    assert.ok(seen.has(id), `未覆蓋 ${id}`);
  }
}

// 8. 量測建議卡與一鍵套用
{
  const W = 400;
  const H = 500;
  const job = (landmarks, extra = {}) => ({ status: "done", photo: "blob:measure", width: W, height: H,
    landmarks: landmarks.map(([x, y]) => [x / W, y / H]), ...extra });
  const faceState = {
    ...xiangfaState, domain: "face", face: { "mouth-form": "mouth-form-1" },
    userPhoto: { face: "blob:face", palm: null },
    measure: { face: job(rotatePts(synthFace({ cornerLift: 6 }), 12), { hairlineY: 70 }), palm: null },
  };
  const faceHtml = renderXiangfa(faceState);
  assert.ok(faceHtml.includes("data-xf-camera") && faceHtml.includes("data-xf-measure"));
  assert.ok(faceHtml.includes("本機量測建議卡") && faceHtml.includes("照片略偏斜，建議正視鏡頭重拍會更準"));
  assert.ok(faceHtml.includes("氣色、紋理") && faceHtml.includes("data-xf-hairline"));
  assert.equal([...faceHtml.matchAll(/data-xf-m-line="\d"/g)].length, 4);
  assert.ok(faceHtml.includes("目前勾選：方口唇紅"));
  assert.match(faceHtml, /一鍵套用建議勾選（4 項）/);

  // 模擬點擊「一鍵套用」
  const panel = { querySelector: () => ({ open: false }) };
  const button = { getAttribute: () => null, closest: (sel) => (sel === ".xf-panel" ? panel : null), dataset: {} };
  const click = { target: { closest: (sel) => (sel === "[data-xf-measure-apply]" ? button : null), matches: () => false } };
  assert.equal(handleXiangfaClick(click, faceState), true);
  assert.equal(faceState.face["mouth-form"], "mouth-form-5");
  assert.ok(faceState.face["thirds-ratio"] && faceState.face["life-palace"] && faceState.face["property-palace"]);
  const appliedHtml = renderXiangfa(faceState);
  assert.ok(appliedHtml.includes("建議已全部套用") && appliedHtml.includes("嘴角上揚（仰月口）"));

  const palmState = {
    ...xiangfaState, domain: "palm", palm: {},
    userPhoto: { face: null, palm: "blob:palm" },
    measure: { face: null, palm: job(synthHand({ index: 150, ring: 165 }), { label: "Left" }) },
  };
  const palmHtml = renderXiangfa(palmState);
  assert.ok(palmHtml.includes("偵測到左手，與目前圖鑑（右手）不同"));
  assert.ok(palmHtml.includes("無名指較長") && palmHtml.includes("掌紋深淺"));
  // 切換為左手圖鑑後，量測左手不再警告；量測右手則提示切換右手
  const leftPalmHtml = renderXiangfa({ ...palmState, palmHand: "left" });
  assert.ok(leftPalmHtml.includes("左手掌圖鑑") && leftPalmHtml.includes('transform="translate(355 0) scale(-1 1)"'));
  assert.ok(!leftPalmHtml.includes("與目前圖鑑"));
  const leftExpectRightWarn = renderXiangfa({
    ...palmState, palmHand: "left",
    measure: { face: null, palm: job(synthHand(), { label: "Right" }) },
  });
  assert.ok(leftExpectRightWarn.includes("偵測到右手，與目前圖鑑（左手）不同"));
  const loading = renderXiangfa({ ...palmState, measure: { face: null, palm: { status: "loading" } } });
  assert.ok(loading.includes("正在本機載入模型") && loading.includes('data-xf-measure\n      aria-disabled="true"'));
  const failed = renderXiangfa({ ...palmState, measure: { face: null, palm: { status: "error", message: "<未偵測到手掌>" } } });
  assert.ok(failed.includes("&lt;未偵測到手掌&gt;"));
  assert.ok(!renderXiangfa({ ...palmState, userPhoto: { face: null, palm: null } }).includes("本機量測建議卡"));
}
// 9. 自託管檔案完整、無外部網址、CSP 正確
{
  const root = new URL(`file://${process.cwd()}/`);
  const sha = (path) => createHash("sha256").update(readFileSync(new URL(path, root))).digest("hex");
  assert.equal(sha("assets/models/face_landmarker.task"), "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff");
  assert.equal(sha("assets/models/hand_landmarker.task"), "fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1");
  for (const file of ["vision_bundle.mjs", "vision_wasm_internal.js", "vision_wasm_internal.wasm", "LICENSE"]) {
    assert.ok(statSync(new URL(`assets/vendor/mediapipe/${file}`, root)).size > 10_000, `缺少 ${file}`);
  }
  const bundle = readFileSync(new URL("assets/vendor/mediapipe/vision_bundle.mjs", root), "utf8");
  assert.ok(!/https?:\/\//.test(bundle), "vision_bundle.mjs 不應含外部網址");
  const page = readFileSync(new URL("page.html", root), "utf8");
  assert.ok(page.includes(`content="default-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data: blob:; worker-src 'self' blob:; base-uri 'none'; form-action 'none'"`));
}
// 10. 照片自動對齊與手動調整
{
  const apply = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  for (const domain of ["face", "palm"]) {
    const tpl = alignTemplates[domain].points;
    assert.deepEqual(Object.keys(tpl).map(Number).sort((a, b) => a - b), [...ALIGN_POINTS[domain]].sort((a, b) => a - b));
    // 把範本點位旋轉 15°、放大 2.4 倍、平移，當成照片點位；對齊後應回到範本
    const a = (15 * Math.PI) / 180;
    const size = domain === "face" ? 478 : 21;
    const lm = Array.from({ length: size }, (_, i) => {
      const [x, y] = tpl[i] ?? [0, 0];
      return [2.4 * (x * Math.cos(a) - y * Math.sin(a)) + 300, 2.4 * (x * Math.sin(a) + y * Math.cos(a)) + 120];
    });
    const fit = autoAlign(domain, lm, tpl);
    assert.equal(fit.flip, false);
    assert.ok(fit.error < 0.05 && Math.abs(fit.rotationDeg + 15) < 0.1, `${domain} 對齊誤差 ${fit.error}`);
    for (const i of ALIGN_POINTS[domain]) {
      const [x, y] = apply(fit.matrix, lm[i]);
      assert.ok(Math.hypot(x - tpl[i][0], y - tpl[i][1]) < 0.1);
    }
    // 橫向拉長 1.5 倍的照片只會被修正到 MAX_STRETCH，保留本人比例
    const wide = lm.map(([x, y]) => [x * 1.5, y]);
    assert.ok(Math.abs(autoAlign(domain, wide, tpl).stretch - 1 / MAX_STRETCH) < 0.01);
  }
  // 與範本左右相反的手會自動翻轉
  const tpl = alignTemplates.palm.points;
  const mirrored = Array.from({ length: 21 }, (_, i) => [600 - (tpl[i]?.[0] ?? 0), tpl[i]?.[1] ?? 0]);
  const flipped = autoAlign("palm", mirrored.map(([x, y]) => [x / 600, y / 500]), tpl, { width: 600, height: 500 });
  assert.equal(flipped.flip, true);
  assert.ok(flipped.error < 0.05);

  const adj = { w: 800, h: 600, x: 10, y: -5, scale: 120, rot: 3, flip: false, keystone: 0, fit: null };
  assert.equal(photoTransform("face", adj), "translate(190 195) rotate(3) scale(1.2) translate(-180 -200) translate(-86.667 0) scale(0.667)");
  assert.ok(photoTransform("face", { ...adj, flip: true }).endsWith("translate(800 0) scale(-1 1)"));
  const aligned = { ...adj, x: 0, y: 0, scale: 100, rot: 0, fit: { matrix: [0.5, 0, 0, 0.5, 3, 4], flip: false } };
  assert.ok(photoTransform("face", aligned).endsWith("matrix(0.5 0 0 0.5 3 4)"));

  const base = { ...xiangfaState, domain: "face", atlasBg: { face: "user", palm: "palmMale38" }, userPhoto: { face: "blob:adj", palm: null } };
  const unaligned = renderXiangfa({ ...base, photoAdjust: { face: { ...adj }, palm: null } });
  for (const key of ["x", "y", "scale", "rot", "keystone"]) assert.ok(unaligned.includes(`data-xf-adj="${key}"`));
  assert.ok(unaligned.includes("data-xf-align") && unaligned.includes("data-xf-drag") && unaligned.includes("data-xf-flip"));
  assert.ok(!unaligned.includes(esc(faceGeometryForAlign.male38.outline)));
  const alignedHtml = renderXiangfa({ ...base, photoAdjust: { face: aligned, palm: null } });
  assert.ok(alignedHtml.includes(esc(faceGeometryForAlign.male38.outline)), "對齊後應改用範本幾何");
  assert.ok(alignedHtml.includes("已自動對齊"));
  assert.ok(renderXiangfa({ ...base, photoDrag: true, photoAdjust: { face: { ...adj }, palm: null } }).includes("xf-atlas-dragging"));

  // 左右翻轉、重設按鈕
  const st = { ...base, photoAdjust: { face: { ...aligned }, palm: null } };
  const press = (attr) => {
    const button = { hasAttribute: (a) => a === attr, closest: (sel) => (sel === ".xf-panel" ? { querySelector: () => ({ open: false }) } : null) };
    return { target: { closest: (sel) => (sel.includes(`[${attr}]`) ? button : null), matches: () => false } };
  };
  assert.ok(handleXiangfaClick(press("data-xf-flip"), st));
  assert.equal(st.photoAdjust.face.flip, true);
  assert.equal(st.photoAdjust.face.fit, null);
  assert.ok(handleXiangfaClick(press("data-xf-adj-reset"), st));
  assert.deepEqual([st.photoAdjust.face.x, st.photoAdjust.face.scale, st.photoAdjust.face.flip], [0, 100, false]);
}
statistics.push("本機量測 20 種建議選項");

const parts = listParts("palm");
const single = parts[0];
const multiple = parts.find(({ select }) => select === "many");
const [first, second] = single.options;
const last = multiple.options.at(-1);
const result = readFeatures("palm", {
  [single.id]: [first.id, second.id],
  [multiple.id]: ["unknown", last.id, last.id],
  bogus: first.id,
});
assert.deepEqual(result.items.map(({ label }) => label), [first.label, last.label]);
assert.deepEqual(result.missing, parts.filter((part) => ![single, multiple].some(({ id }) => id === part.id)).map(({ name }) => name));
assert.deepEqual(result.counts, Object.fromEntries(tones.map((tone) => [tone,
  [first, last].filter((option) => option.tone === tone).length])));
for (const topic of Object.keys(TOPIC_NAMES)) {
  assert.deepEqual(result.byTopic[topic].map(({ label }) => label),
    [first, last].filter(({ topics }) => topics.includes(topic)).map(({ label }) => label));
}
assert.equal(readFeatures("palm", { [single.id]: ["unknown", first.id] }).items.length, 0);
assert.equal(readFeatures("palm", { [single.id]: "unknown" }).items.length, 0);
assert.deepEqual(partsByRegion("unknown", "shape"), []);
assert.equal(result.disclaimer, DISCLAIMER);
assert.equal(esc('<script>"\'&</script>'), "&lt;script&gt;&quot;&#39;&amp;&lt;/script&gt;");

const unsafe = KB.palm.groups[0].parts[0].options[0];
const savedLabel = unsafe.label;
try {
  unsafe.label = "<script>測試</script>";
  const html = renderXiangfa({ ...xiangfaState, palm: { [single.id]: first.id } });
  assert.ok(html.includes("&lt;script&gt;測試&lt;/script&gt;"));
  assert.ok(!html.includes(unsafe.label));
} finally {
  unsafe.label = savedLabel;
}

const facePhotoHtml = renderXiangfa({ ...xiangfaState, domain: "face", atlasBg: "male38", partRegion: "eyes" });
assert.ok(facePhotoHtml.includes("assets/face/male-38.webp"));
assert.ok(facePhotoHtml.includes("assets/face/eyes-brows-ab.webp"));
const faceFemaleHtml = renderXiangfa({ ...xiangfaState, domain: "face", atlasBg: "female33", partRegion: "ears" });
assert.ok(faceFemaleHtml.includes("assets/face/female-33.webp"));
assert.ok(faceFemaleHtml.includes("assets/face/ear-ab.webp"));
const faceLineHtml = renderXiangfa({ ...xiangfaState, domain: "face", atlasBg: "line" });
assert.ok(!faceLineHtml.includes("xf-atlas-photo"));
const faceUserHtml = renderXiangfa({ ...xiangfaState, domain: "face", atlasBg: "user", userPhoto: "blob:test-local", partRegion: "nose" });
assert.ok(faceUserHtml.includes("blob:test-local"));
assert.ok(faceUserHtml.includes("本機照片比對中"));

const palmPhotoHtml = renderXiangfa({ ...xiangfaState, domain: "palm", partRegion: "life" });
assert.ok(palmPhotoHtml.includes("assets/palm/palm-male-38.webp"));
assert.ok(palmPhotoHtml.includes("assets/palm/palm-lines-quality-ab.webp"));
const palmFemaleHtml = renderXiangfa({ ...xiangfaState, domain: "palm", atlasBg: { ...xiangfaState.atlasBg, palm: "palmFemale33" }, partRegion: "venus" });
assert.ok(palmFemaleHtml.includes("assets/palm/palm-female-33.webp"));
assert.ok(palmFemaleHtml.includes("assets/palm/palm-mounts-ab.webp"));


// 真人底圖的對齊幾何：每張底圖都要有完整的部位資料，且切換底圖後圖鑑仍標出每個部位
const finite = (values) => values.every((value) => Number.isFinite(value));
for (const [domain, geometry, presets] of [["face", faceGeometry, ["male38", "female33", "male48", "male62"]], ["palm", palmGeometry, ["palmMale38", "palmFemale33"]]]) {
  for (const preset of presets) {
    const geo = geometry[preset];
    assert.ok(geo && geo.outline.startsWith("M"), `${preset} 缺少輪廓`);
    if (domain === "face") {
      for (const key of ["ears", "brows", "eyes", "nose", "mouth"]) assert.ok(geo.features[key][0].startsWith("M") && finite(geo.features[key].slice(1)), `${preset} ${key}`);
      for (const key of ["yintang", "nosetip", "tianzhai", "leitang", "nupu", "yuwei", "shangen", "yima", "guanlu", "tiancang", "riyue"]) assert.ok(finite(geo.palaces[key]), `${preset} ${key}`);
      for (const group of Object.values(geo.moles)) for (const point of Object.values(group)) assert.ok(finite(point));
      assert.equal(Object.values(geo.moles).flatMap(Object.keys).length, 24);
    } else {
      for (const key of ["life", "head", "heart", "fate", "sun", "health", "marriage", "girdle", "wrist"]) assert.ok(geo.lines[key][0].startsWith("M") && finite(geo.lines[key].slice(1)), `${preset} ${key}`);
      for (const key of ["venus", "jupiter", "saturn", "apollo", "mercury", "luna", "mars1", "mars2", "plain"]) assert.ok(finite(geo.mounts[key]), `${preset} ${key}`);
      assert.ok(geo.thumb[0] > 177.5 && geo.mounts.venus[0] > geo.mounts.luna[0], `${preset} 應為右手掌心（拇指與金星丘在右側）`);
    }
    const html = renderXiangfa({ ...xiangfaState, domain, atlasBg: { face: "male38", palm: "palmMale38", [domain]: preset } });
    for (const part of listParts(domain)) assert.ok(html.includes(`data-xf-part-region="${part.region}"`), `${preset} 圖鑑缺少 ${part.region}`);
  }
}
// 手相對齊範本：右手對齊右手範本不翻轉，左手對齊左手範本亦不翻轉
assert.equal(autoAlign("palm", synthHand(), getAlignTemplatePoints("palm", { palmHand: "right" })).flip, false);
const synthLeftHand = synthHand().map(([x, y]) => [400 - x, y]);
assert.equal(autoAlign("palm", synthLeftHand, getAlignTemplatePoints("palm", { palmHand: "left" }), { width: 400, height: 500 }).flip, false);
// 點擊切換左右手
{
  const s = { ...xiangfaState, palmHand: "right" };
  const panel = { querySelector: () => ({ open: false }) };
  const btn = { getAttribute: () => null, closest: (sel) => (sel === ".xf-panel" ? panel : null), dataset: { xfHand: "left" } };
  const ev = { target: { closest: (sel) => (sel.includes("[data-xf-hand]") ? btn : null), matches: () => false } };
  assert.equal(handleXiangfaClick(ev, s), true);
  assert.equal(getPalmHand(s), "left");
}

// ───────────────────────── 新手流程分類、問句、衝突合成與跳過驗證 ─────────────────────────
{
  const validRatings = ["favorable", "steady", "caution"];
  const validAutoStatuses = ["auto", "partial", "expandable", "manual"];
  const validModes = ["ab", "cards", "multi"];
  const topicKeys = Object.keys(NOVICE_TOPICS);
  assert.equal(topicKeys.length, 10);

  for (const domain of ["palm", "face"]) {
    const parts = listParts(domain);
    const coreCountByTopic = Object.fromEntries(topicKeys.map((t) => [t, 0]));

    for (const part of parts) {
      const ctx = `${domain}/${part.id}`;
      assert.ok(Array.isArray(part.quickTopics), `${ctx} 缺少 quickTopics`);
      for (const t of part.quickTopics) {
        assert.ok(Object.hasOwn(NOVICE_TOPICS, t), `${ctx} 非法 quickTopic: ${t}`);
        coreCountByTopic[t]++;
      }

      assert.ok(part.autoMeasure && validAutoStatuses.includes(part.autoMeasure.status), `${ctx} autoMeasure 錯誤`);
      assert.equal(typeof part.autoMeasure.skipWhenMeasured, "boolean", `${ctx} skipWhenMeasured 應為布林值`);

      const q = part.noviceQuestion;
      assert.ok(q && text(q.prompt) && validModes.includes(q.mode), `${ctx} noviceQuestion 格式錯誤`);
      assert.ok(Array.isArray(q.choices) && q.choices.length >= 2, `${ctx} choices 過少`);
      const optIds = new Set(part.options.map((o) => o.id));
      for (const c of q.choices) {
        assert.ok(text(c.key) && text(c.label) && optIds.has(c.optionId), `${ctx} choice ${c.key} 指向無效 optionId`);
      }

      for (const opt of part.options) {
        const octx = `${ctx}/${opt.id}`;
        assert.ok(opt.topicReadings && typeof opt.topicReadings === "object", `${octx} 缺少 topicReadings`);
        const trEntries = Object.entries(opt.topicReadings);
        assert.ok(trEntries.length > 0, `${octx} topicReadings 不得為空`);
        for (const [topic, tr] of trEntries) {
          assert.ok(Object.hasOwn(NOVICE_TOPICS, topic), `${octx} 非法主題 ${topic}`);
          assert.ok(validRatings.includes(tr.rating), `${octx}/${topic} 非法評等 ${tr.rating}`);
          assert.ok([1, 2, 3].includes(tr.weight), `${octx}/${topic} 非法權重 ${tr.weight}`);
          assert.ok(text(tr.summary), `${octx}/${topic} 缺少白話短句`);
          if (tr.rating === "caution") {
            assert.ok(text(tr.advice), `${octx}/${topic} 留意評等必須附建議`);
          }
        }
      }
    }

    // 確保 10 大主題在單看手相或單看面相時，快速看皆有 3～5 個核心部位
    for (const [topic, count] of Object.entries(coreCountByTopic)) {
      assert.ok(count >= 3 && count <= 5, `${domain}/${topic} 快速看核心數為 ${count}，應介於 3～5`);
    }
  }

  // 驗證同特徵跨主題不同評等（斷掌：事業有利、感情留意）與健康線反轉（無紋有利）
  const simian2 = listParts("palm").find((p) => p.id === "simian").options.find((o) => o.id === "simian-2");
  assert.equal(simian2.topicReadings.career.rating, "favorable");
  assert.equal(simian2.topicReadings.love.rating, "caution");
  assert.ok(text(simian2.topicReadings.love.advice));

  const healthNone = listParts("palm").find((p) => p.id === "health-course").options.find((o) => o.id === "health-course-3");
  assert.equal(healthNone.topicReadings.health.rating, "favorable");

  // 驗證拍照自動量測跳過問句
  const qNoPhoto = getNoviceQuestions({ domains: ["face"], topics: ["wealth"], mode: "quick" });
  assert.ok(qNoPhoto.questions.some((q) => q.partId === "property-palace"));
  const qWithPhoto = getNoviceQuestions({
    domains: ["face"],
    topics: ["wealth"],
    mode: "quick",
    measured: { face: { "property-palace": "property-palace-1" } },
  });
  assert.ok(!qWithPhoto.questions.some((q) => q.partId === "property-palace"));
  assert.equal(qWithPhoto.autoFilled.length, 1);

  // 驗證衝突合成（感情：感情線有利 + 斷掌留意 → conflict=true 且附建議）
  const conflictReport = buildNoviceReport({
    domains: ["palm"],
    topics: ["love"],
    mode: "quick",
    selections: {
      palm: {
        "heart-course": "heart-course-1",
        "marriage-course": "marriage-course-1",
        "venus-mount": "venus-mount-1",
        "simian": "simian-2",
      },
    },
  });
  const loveRep = conflictReport.topicReports[0];
  assert.equal(loveRep.conflict, true);
  assert.equal(loveRep.conflictBadge, "有亮點・需微調");
  assert.ok(loveRep.summary.includes("亮點與小提醒"));
  assert.ok(text(loveRep.topAdvice));
  assert.ok(conflictReport.highlights.length >= 3 && conflictReport.highlights.length <= 5);

  // 驗證全跳過與部分跳過降級呈現（不當作平穩，且標示尚未判斷）
  const skippedReport = buildNoviceReport({
    domains: ["palm"],
    topics: ["children", "wealth"],
    mode: "quick",
    selections: { palm: { "digit-gaps": "digit-gaps-1" } },
    skipped: { palm: { "venus-mount": true, "wrist-course": true, "marriage-course": true } },
  });
  const childRep = skippedReport.topicReports.find((r) => r.topic === "children");
  const wealthRep = skippedReport.topicReports.find((r) => r.topic === "wealth");
  assert.equal(childRep.completeness, "empty");
  assert.equal(childRep.rating, "unknown");
  assert.equal(childRep.ratingLabel, NOVICE_RATINGS.unknown.label);
  assert.ok(childRep.note.includes("淚堂"));
  assert.equal(wealthRep.completeness, "partial");
  assert.ok(wealthRep.summary.startsWith("就目前觀察到的項目來看"));
  assert.ok(skippedReport.skippedItems.length >= 3);

  // 驗證首頁與新手六步驟 UI 渲染＋互動狀態機＋「為什麼？」跳轉進階圖鑑
  const uiState = {
    ...xiangfaState,
    appView: "home",
    palm: {},
    face: {},
    novice: {
      step: 1,
      domains: ["palm"],
      topics: ["love"],
      mode: "quick",
      qIndex: 0,
      skipped: { palm: {}, face: {} },
      returnToReport: false,
    },
  };
  const homeHtml = renderXiangfa(uiState);
  assert.ok(homeHtml.includes("看手面相（新手）") && homeHtml.includes("進階學習（圖鑑）"));

  // 模擬點擊「開始看手面相」
  const makeEvent = (attrs) => ({
    target: {
      closest: (sel) => {
        for (const [key, val] of Object.entries(attrs)) {
          if (sel.includes(`[${key}]`)) {
            const dataset = {};
            for (const [k, v] of Object.entries(attrs)) {
              const camel = k.replace(/^data-/, "").replace(/-([a-z])/g, (_, c) => c.toUpperCase());
              dataset[camel] = String(v);
            }
            return { dataset, getAttribute: () => null };
          }
        }
        return null;
      },
      matches: () => false,
    },
  });

  assert.equal(handleXiangfaClick(makeEvent({ "data-nv-start": "true" }), uiState), true);
  assert.equal(uiState.appView, "novice");
  assert.equal(uiState.novice.step, 1);

  // 進入步驟 5 問答並驗證渲染進度條與對照圖
  uiState.novice.domains = ["palm"];
  uiState.novice.topics = ["love"];
  uiState.novice.step = 5;
  const qaHtml = renderXiangfa(uiState);
  assert.ok(qaHtml.includes("第 1 / 4 題") && qaHtml.includes("看不出來，先跳過"));

  // 模擬答第一題（heart-course-1）後自動進到第 2 題，接著跳過第二題
  assert.equal(handleXiangfaClick(makeEvent({
    "data-nv-answer": "heart-course-1",
    "data-nv-q-domain": "palm",
    "data-nv-q-part": "heart-course",
    "data-nv-q-multi": "false",
  }), uiState), true);
  assert.equal(uiState.palm["heart-course"], "heart-course-1");
  assert.equal(uiState.novice.qIndex, 1);

  assert.equal(handleXiangfaClick(makeEvent({
    "data-nv-skip": "true",
    "data-nv-q-domain": "palm",
    "data-nv-q-part": "simian",
  }), uiState), true);
  assert.equal(uiState.novice.skipped.palm.simian, true);

  // 檢視步驟 6 結果報告：應包含總覽、白話總結、尚未判斷補答與「為什麼？」按鈕
  uiState.novice.step = 6;
  const reportHtml = renderXiangfa(uiState);
  assert.ok(reportHtml.includes("你的手面相觀察報告") && reportHtml.includes("白話總結"));
  assert.ok(reportHtml.includes("尚未判斷的部位") && reportHtml.includes("為什麼？"));

  // 點選「為什麼？」跳轉到進階學習對應部位，且顯示「返回新手報告」
  assert.equal(handleXiangfaClick(makeEvent({ "data-nv-why": "palm:heart-course" }), uiState), true);
  assert.equal(uiState.appView, "atlas");
  assert.equal(uiState.domain, "palm");
  assert.equal(uiState.partRegion, "heart");
  assert.equal(uiState.novice.returnToReport, true);
  assert.ok(renderXiangfa(uiState).includes("返回新手報告"));

  statistics.push("新手 10 大主題分類與六步驟介面驗證通過");
}

console.log(`手相面相驗證通過：${statistics.join("；")}。`);
