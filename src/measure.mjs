// 純函式量測核心：輸入 MediaPipe landmark（像素座標或正規化座標＋影像尺寸），輸出量測數據與建議選項。
// 不依賴 DOM 或瀏覽器 API，可直接在 Node 以 npm test 驗證。

// MediaPipe Face Landmarker（478 點）使用到的索引。「右」「左」指受測者本人的右／左。
export const FACE_IDX = {
  foreheadTop: 10, glabella: 9, subnasale: 2, chin: 152, noseTip: 1,
  cheekRight: 234, cheekLeft: 454,
  rightEye: { outer: 33, inner: 133, upper: 159, lower: 145 },
  leftEye: { outer: 263, inner: 362, upper: 386, lower: 374 },
  rightBrow: { inner: 55, lower: [52, 65] },
  leftBrow: { inner: 285, lower: [282, 295] },
  mouth: { right: 61, left: 291, upperInner: 13, lowerInner: 14 },
};
// MediaPipe Hand Landmarker（21 點）
export const HAND_IDX = {
  wrist: 0, indexMcp: 5, indexTip: 8, middleMcp: 9, middleTip: 12, ringMcp: 13, ringTip: 16, pinkyMcp: 17,
};

// 判定門檻集中在此，方便日後依實測資料微調
export const THRESHOLDS = {
  rollDeg: 8,            // 兩眼連線傾斜超過此角度提醒
  yawRatio: 0.72,        // 鼻尖到左右臉緣距離比（短／長）低於此值視為側臉
  thirdsBand: 4,         // 三停差距在 ±4 個百分點內視為均等
  hairlineLift: 0.42,    // 髮際線預設：從 MediaPipe 額頂點（10）再往上推「額頂到眉心距離」的倍數
  browGap: [0.85, 1.15], // 印堂寬度＝眉頭間距 ÷ 平均眼寬
  lidBrow: [1.0, 1.8] , // 田宅寬窄＝上眼瞼到眉下緣距離 ÷ 眼睛高度（開眼）
  mouthCorner: 0.035,    // 口角相對唇中線高度 ÷ 嘴寬，超過此值才視為明顯上揚／下垂
  digit: [0.78, 0.85, 0.92],
  indexRingEqual: 0.025, // 食指、無名指長度差 < 2.5% 視為等長
  indexRingBase: 0.05,   // 指根（MCP）沿手軸高低差 ÷ 掌長，超過此值視為指根高低明顯不同
};

const toPoint = (p, w = 1, h = 1) => (Array.isArray(p) ? { x: p[0] * w, y: p[1] * h } : { x: p.x * w, y: p.y * h });
/** 將正規化 landmark（0–1）換成像素座標，避免非正方形照片的長寬比扭曲比例 */
export const toPixels = (landmarks, width = 1, height = 1) => landmarks.map((p) => toPoint(p, width, height));

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const mid = (...ps) => ({ x: ps.reduce((s, p) => s + p.x, 0) / ps.length, y: ps.reduce((s, p) => s + p.y, 0) / ps.length });
const pathLength = (pts) => pts.slice(1).reduce((sum, p, i) => sum + dist(pts[i], p), 0);
const round = (value, digits = 3) => Math.round(value * 10 ** digits) / 10 ** digits;

/** 依角度（弧度）繞 origin 旋轉，用來扣除頭部傾斜 */
function rotate(p, origin, angle) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const d = sub(p, origin);
  return { x: origin.x + d.x * cos - d.y * sin, y: origin.y + d.x * sin + d.y * cos };
}

// ───────────────────────── 面相 ─────────────────────────

/** 拍照姿態：roll（兩眼連線傾斜角，度）與 yaw（左右臉寬比） */
export function facePose(pts) {
  const { rightEye: re, leftEye: le } = FACE_IDX;
  const rightCenter = mid(pts[re.outer], pts[re.inner]);
  const leftCenter = mid(pts[le.outer], pts[le.inner]);
  // 照片中受測者右眼在畫面左側；roll 為畫面中「右眼→左眼」連線與水平的夾角
  const roll = Math.atan2(leftCenter.y - rightCenter.y, leftCenter.x - rightCenter.x);
  const nose = pts[FACE_IDX.noseTip];
  const dRight = Math.abs(nose.x - pts[FACE_IDX.cheekRight].x);
  const dLeft = Math.abs(pts[FACE_IDX.cheekLeft].x - nose.x);
  const yawRatio = Math.min(dRight, dLeft) / Math.max(dRight, dLeft, 1e-9);
  const rollDeg = (roll * 180) / Math.PI;
  const warnings = [];
  if (Math.abs(rollDeg) > THRESHOLDS.rollDeg) warnings.push("roll");
  if (yawRatio < THRESHOLDS.yawRatio) warnings.push("yaw");
  return { roll, rollDeg: round(rollDeg, 1), yawRatio: round(yawRatio), warnings, ok: warnings.length === 0 };
}

/** 扣除傾斜後的點位（以兩眼中點為軸心轉正） */
export function levelFace(pts) {
  const { roll } = facePose(pts);
  const { rightEye: re, leftEye: le } = FACE_IDX;
  const origin = mid(pts[re.outer], pts[re.inner], pts[le.outer], pts[le.inner]);
  return pts.map((p) => rotate(p, origin, -roll));
}

/** 三停關鍵高度（轉正後的 y）。hairlineY 可由使用者微調覆寫 */
export function thirdsLines(pts, { hairlineY } = {}) {
  const lv = levelFace(pts);
  const y1 = lv[FACE_IDX.glabella].y;
  const y2 = lv[FACE_IDX.subnasale].y;
  const y3 = lv[FACE_IDX.chin].y;
  const top = lv[FACE_IDX.foreheadTop].y;
  const estimated = top - (y1 - top) * THRESHOLDS.hairlineLift;
  return { y0: Number.isFinite(hairlineY) ? hairlineY : estimated, y0Estimated: estimated, y1, y2, y3 };
}

/** 由四條水平線算出上中下停百分比並給出建議 */
export function thirdsFromLines({ y0, y1, y2, y3 }) {
  const parts = [y1 - y0, y2 - y1, y3 - y2].map((v) => Math.max(v, 0));
  const total = parts.reduce((a, b) => a + b, 0) || 1;
  const pct = parts.map((v) => (v / total) * 100);
  const [upper, middle, lower] = pct.map((v) => round(v, 1));
  const spread = Math.max(...pct) - Math.min(...pct);
  let optionId;
  if (Math.max(...pct.map((v) => Math.abs(v - 100 / 3))) <= THRESHOLDS.thirdsBand) optionId = "thirds-ratio-1";
  else optionId = `thirds-ratio-${2 + pct.indexOf(Math.max(...pct))}`;
  return { upper, middle, lower, spread: round(spread, 1), optionId };
}

export function measureThirds(pts, options) {
  const lines = thirdsLines(pts, options);
  return { ...lines, ...thirdsFromLines(lines) };
}

const eyeWidth = (pts, eye) => dist(pts[eye.outer], pts[eye.inner]);
const eyeHeight = (pts, eye) => dist(pts[eye.upper], pts[eye.lower]);

/** 印堂寬度：兩眉頭內側距離 ÷ 平均單眼寬度 */
export function measureBrowGap(pts) {
  const { rightEye, leftEye, rightBrow, leftBrow } = FACE_IDX;
  const gap = dist(pts[rightBrow.inner], pts[leftBrow.inner]);
  const ratio = gap / ((eyeWidth(pts, rightEye) + eyeWidth(pts, leftEye)) / 2);
  const [narrow, wide] = THRESHOLDS.browGap;
  const optionId = ratio < narrow ? "life-palace-3" : ratio > wide ? "life-palace-1" : "life-palace-2";
  return { ratio: round(ratio), optionId };
}

/** 田宅寬窄：上眼瞼到眉下緣的平均垂直距 ÷ 眼睛高度 */
export function measureLidBrow(pts) {
  const lv = levelFace(pts);
  const side = (eye, brow) => {
    const browY = mid(...brow.lower.map((i) => lv[i])).y;
    return { gap: lv[eye.upper].y - browY, height: Math.abs(lv[eye.lower].y - lv[eye.upper].y) };
  };
  const r = side(FACE_IDX.rightEye, FACE_IDX.rightBrow);
  const l = side(FACE_IDX.leftEye, FACE_IDX.leftBrow);
  const ratio = (r.gap + l.gap) / 2 / Math.max((r.height + l.height) / 2, 1e-9);
  const [narrow, wide] = THRESHOLDS.lidBrow;
  const optionId = ratio < narrow ? "property-palace-3" : ratio > wide ? "property-palace-1" : "property-palace-2";
  return { ratio: round(ratio), optionId };
}

/** 口角朝向：嘴角平均高度相對唇中線（轉正後），正值代表上揚。平直時不給建議 */
export function measureMouthCorners(pts) {
  const lv = levelFace(pts);
  const { right, left, upperInner, lowerInner } = FACE_IDX.mouth;
  const centerY = mid(lv[upperInner], lv[lowerInner]).y;
  const cornerY = mid(lv[right], lv[left]).y;
  const lift = (centerY - cornerY) / Math.max(dist(lv[right], lv[left]), 1e-9);
  const t = THRESHOLDS.mouthCorner;
  const direction = lift > t ? "up" : lift < -t ? "down" : "flat";
  const optionId = direction === "up" ? "mouth-form-5" : direction === "down" ? "mouth-form-6" : null;
  return { lift: round(lift), direction, optionId };
}

/** 面相總量測：landmarks 可為正規化座標，搭配 width/height 換成像素 */
export function measureFace(landmarks, { width = 1, height = 1, hairlineY } = {}) {
  if (!Array.isArray(landmarks) || landmarks.length < 468) throw new Error("需要 MediaPipe Face Landmarker 的 468／478 點座標");
  const pts = toPixels(landmarks, width, height);
  const pose = facePose(pts);
  const thirds = measureThirds(pts, { hairlineY });
  const browGap = measureBrowGap(pts);
  const lidBrow = measureLidBrow(pts);
  const mouth = measureMouthCorners(pts);
  return {
    domain: "face",
    pose,
    thirds,
    browGap,
    lidBrow,
    mouth,
    suggestions: faceSuggestions({ thirds, browGap, lidBrow, mouth }),
  };
}

export function faceSuggestions({ thirds, browGap, lidBrow, mouth }) {
  return [
    { partId: "thirds-ratio", optionId: thirds.optionId,
      value: `上 ${thirds.upper}%／中 ${thirds.middle}%／下 ${thirds.lower}%` },
    { partId: "life-palace", optionId: browGap.optionId, value: `眉頭間距 ÷ 眼寬 = ${browGap.ratio.toFixed(2)}` },
    { partId: "property-palace", optionId: lidBrow.optionId, value: `眉眼距 ÷ 眼高 = ${lidBrow.ratio.toFixed(2)}` },
    { partId: "mouth-form", optionId: mouth.optionId,
      value: `口角相對唇線 ${mouth.lift >= 0 ? "+" : ""}${(mouth.lift * 100).toFixed(1)}%`,
      note: mouth.optionId ? undefined : "平直適中，請依唇形參考圖自選" },
  ];
}

// ───────────────────────── 手相 ─────────────────────────

/**
 * 左右手判斷：優先採用 MediaPipe handedness 標籤。實測本工具的未鏡像掌心照（含真人底圖與其左右翻轉版），
 * 標籤皆與幾何方向一致，故直接採用；標籤缺漏時，以「掌心朝鏡頭、手指朝上」的幾何方向推估
 * （右手掌心照的拇指在畫面右側）。
 */
export function handSide(pts, { label } = {}) {
  if (label === "Left" || label === "Right") return { side: label.toLowerCase(), source: "handedness" };
  const up = sub(pts[HAND_IDX.middleMcp], pts[HAND_IDX.wrist]);
  const across = sub(pts[HAND_IDX.pinkyMcp], pts[HAND_IDX.indexMcp]);
  const cross = up.x * across.y - up.y * across.x;
  return { side: cross < 0 ? "right" : "left", source: "geometry" };
}

/** 掌指比例：中指長（MCP 9 → TIP 12，沿指節累加）÷ 手掌長（WRIST 0 → MCP 9） */
export function measureDigitRatio(pts) {
  const finger = pathLength([9, 10, 11, 12].map((i) => pts[i]));
  const palm = dist(pts[HAND_IDX.wrist], pts[HAND_IDX.middleMcp]);
  const ratio = finger / Math.max(palm, 1e-9);
  const [low, mid2, high] = THRESHOLDS.digit;
  const optionId = ratio > high ? "digit-ratio-1" : ratio >= mid2 ? "digit-ratio-2" : ratio >= low ? "digit-ratio-4" : "digit-ratio-3";
  return { ratio: round(ratio), optionId };
}

/** 食指與無名指：指長比（MCP→TIP）與沿手軸的指根、指尖高度差 */
export function measureIndexRing(pts) {
  const index = pathLength([5, 6, 7, 8].map((i) => pts[i]));
  const ring = pathLength([13, 14, 15, 16].map((i) => pts[i]));
  const wrist = pts[HAND_IDX.wrist];
  const axis = sub(pts[HAND_IDX.middleMcp], wrist);
  const palm = Math.hypot(axis.x, axis.y) || 1e-9;
  const along = (p) => { const d = sub(p, wrist); return (d.x * axis.x + d.y * axis.y) / palm; };
  const lengthDiff = (index - ring) / ((index + ring) / 2);
  const baseDiff = (along(pts[HAND_IDX.indexMcp]) - along(pts[HAND_IDX.ringMcp])) / palm;
  const tipDiff = (along(pts[HAND_IDX.indexTip]) - along(pts[HAND_IDX.ringTip])) / palm;
  let optionId;
  if (Math.abs(lengthDiff) < THRESHOLDS.indexRingEqual) {
    optionId = Math.abs(baseDiff) > THRESHOLDS.indexRingBase ? "index-ring-4" : "index-ring-2";
  } else {
    optionId = lengthDiff > 0 ? "index-ring-1" : "index-ring-3";
  }
  return { ratio: round(index / ring), lengthDiff: round(lengthDiff), baseDiff: round(baseDiff), tipDiff: round(tipDiff), optionId };
}

export function measureHand(landmarks, { width = 1, height = 1, label } = {}) {
  if (!Array.isArray(landmarks) || landmarks.length < 21) throw new Error("需要 MediaPipe Hand Landmarker 的 21 點座標");
  const pts = toPixels(landmarks, width, height);
  const hand = handSide(pts, { label });
  const digit = measureDigitRatio(pts);
  const indexRing = measureIndexRing(pts);
  return {
    domain: "palm",
    hand,
    digit,
    indexRing,
    suggestions: [
      { partId: "digit-ratio", optionId: digit.optionId, value: `中指 ÷ 掌長 = ${digit.ratio.toFixed(2)}` },
      { partId: "index-ring", optionId: indexRing.optionId,
        value: `食指 ÷ 無名指 = ${indexRing.ratio.toFixed(3)}（${indexRing.lengthDiff >= 0 ? "+" : ""}${(indexRing.lengthDiff * 100).toFixed(1)}%）` },
    ],
  };
}

// ───────────────────────── 照片自動對齊 ─────────────────────────

// 用來貼合範本的點：臉取輪廓、眼角、鼻、口、下巴；手取掌根與指根（手指張開程度因人而異，不納入）
export const ALIGN_POINTS = {
  face: [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149,
    150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 33, 133, 263, 362, 1, 2, 61, 291],
  palm: [0, 1, 2, 5, 9, 13, 17],
};
// 決定旋轉角的軸線：臉為右眼中心→左眼中心，手為掌根→中指根
const ALIGN_AXIS = {
  face: (p) => [mid(p[33], p[133]), mid(p[263], p[362])],
  palm: (p) => [p[HAND_IDX.wrist], p[HAND_IDX.middleMcp]],
};
export const MAX_STRETCH = 1.2; // 橫向與縱向縮放比最多差 20%，保留本人臉型與掌型

/** 手掌在畫面中的鏡像方向：掌心照右手為 -1、左手為 1（與 handSide 的幾何判斷一致） */
export function handChirality(pts) {
  const up = sub(pts[HAND_IDX.middleMcp], pts[HAND_IDX.wrist]);
  const across = sub(pts[HAND_IDX.pinkyMcp], pts[HAND_IDX.indexMcp]);
  return Math.sign(up.x * across.y - up.y * across.x) || 1;
}

/**
 * 求出把照片貼合到範本的變換：旋轉（依軸線）＋橫縱各自縮放（限制差距）＋平移，不含剪切。
 * points：照片像素座標（全部點位）；template：{ index: [x, y] } 圖鑑座標。
 * 回傳 SVG matrix(a b c d e f)，x' = a·x + c·y + e、y' = b·x + d·y + f。
 * flip=true 代表先把照片左右翻轉（x → width − x）再貼合，供左右手與圖鑑方向不同時使用。
 */
export function fitToTemplate(domain, points, template, { width = 1, flip = false } = {}) {
  const src = flip ? points.map((p) => ({ x: width - p.x, y: p.y })) : points;
  const tpl = [];
  for (const [i, xy] of Object.entries(template)) tpl[i] = { x: xy[0], y: xy[1] };
  const [sa, sb] = ALIGN_AXIS[domain](src);
  const [ta, tb] = ALIGN_AXIS[domain](tpl);
  const angle = Math.atan2(tb.y - ta.y, tb.x - ta.x) - Math.atan2(sb.y - sa.y, sb.x - sa.x);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const ids = ALIGN_POINTS[domain].filter((i) => tpl[i] && src[i]);
  const r = ids.map((i) => ({ x: src[i].x * cos - src[i].y * sin, y: src[i].x * sin + src[i].y * cos }));
  const t = ids.map((i) => tpl[i]);
  const mean = (arr, k) => arr.reduce((s, p) => s + p[k], 0) / arr.length;
  const slope = (k) => {
    const mr = mean(r, k);
    const mt = mean(t, k);
    let num = 0;
    let den = 0;
    r.forEach((p, n) => { num += (p[k] - mr) * (t[n][k] - mt); den += (p[k] - mr) ** 2; });
    return num / (den || 1e-9);
  };
  let sx = slope("x");
  let sy = slope("y");
  const s = Math.sqrt(Math.abs(sx * sy));
  const ratio = Math.min(MAX_STRETCH, Math.max(1 / MAX_STRETCH, Math.abs(sx / sy)));
  sx = s * Math.sqrt(ratio);
  sy = s / Math.sqrt(ratio);
  const tx = mean(t, "x") - sx * mean(r, "x");
  const ty = mean(t, "y") - sy * mean(r, "y");
  const matrix = [sx * cos, sy * sin, -sx * sin, sy * cos, tx, ty].map((v) => round(v, 5));
  const apply = (p) => ({ x: matrix[0] * p.x + matrix[2] * p.y + matrix[4], y: matrix[1] * p.x + matrix[3] * p.y + matrix[5] });
  const error = ids.reduce((sum, i) => sum + dist(apply(src[i]), tpl[i]), 0) / ids.length;
  return { matrix, flip, rotationDeg: round((angle * 180) / Math.PI, 1), stretch: round(sx / sy), error: round(error, 2) };
}

/** 自動對齊：手相會依左右手與範本方向決定是否翻轉 */
export function autoAlign(domain, landmarks, template, { width = 1, height = 1 } = {}) {
  const pts = toPixels(landmarks, width, height);
  let flip = false;
  if (domain === "palm") {
    const tpl = [];
    for (const [i, xy] of Object.entries(template)) tpl[i] = { x: xy[0], y: xy[1] };
    flip = handChirality(pts) !== handChirality(tpl);
  }
  return fitToTemplate(domain, pts, template, { width, flip });
}
