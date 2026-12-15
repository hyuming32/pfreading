import { KB, TOPIC_NAMES, listParts, partsByRegion, readFeatures } from "./engine.mjs";
import { createNoviceState, handleNoviceClick, renderAppNav, renderHomeView, renderNoviceView } from "./novice-ui.mjs";
import faceGeometry from "./face-geometry.json";
import palmGeometry from "./palm-geometry.json";

export const xiangfaState = {
  appView: "atlas",
  domain: "palm",
  palmHand: "right",
  palm: {},
  face: {},
  focus: null,
  atlasBg: { face: "male38", palm: "palmMale38" },
  userPhoto: { face: null, palm: null },
  photoAdjust: { face: null, palm: null },
  photoDrag: false,
  lightbox: null,
  measure: { face: null, palm: null },
  novice: createNoviceState(),
};

export const getPalmHand = (state) => (state?.palmHand === "left" ? "left" : "right");
const palmHandName = (hand) => (hand === "left" ? "左手" : "右手");

export const esc = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);

const toneNames = { good: "順勢", neutral: "平常", caution: "留意" };
const faceAtlasPresets = {
  male38: { label: "男相 38歲", src: "assets/face/male-38.webp", x: -36, y: 14, w: 432, h: 395 },
  female33: { label: "女相 33歲", src: "assets/face/female-33.webp", x: -22, y: 0, w: 404, h: 442 },
  male48: { label: "中年 48歲", src: "assets/face/male-48.webp", x: -36, y: 14, w: 432, h: 395 },
  male62: { label: "晚年 62歲", src: "assets/face/male-62.webp", x: -36, y: 14, w: 432, h: 395 },
  line: { label: "線條示意", src: null },
};
const palmAtlasPresets = {
  palmMale38: { label: "男手 38歲", src: "assets/palm/palm-male-38.webp", x: 10, y: 12, w: 335, h: 502 },
  palmFemale33: { label: "女手 33歲", src: "assets/palm/palm-female-33.webp", x: 10, y: 12, w: 335, h: 502 },
  line: { label: "線條示意", src: null },
};
const atlasPresetsByDomain = { face: faceAtlasPresets, palm: palmAtlasPresets };
const defaultAtlasBg = { face: "male38", palm: "palmMale38" };
const atlasBox = { face: [360, 400], palm: [355, 495] };

const getAtlasBg = (state, domain) => {
  if (typeof state?.atlasBg === "string") return state.atlasBg;
  return state?.atlasBg?.[domain] ?? defaultAtlasBg[domain];
};
const getUserPhoto = (state, domain) => (typeof state?.userPhoto === "string" ? state.userPhoto : state?.userPhoto?.[domain] ?? null);

const palmOutline = "M230 479 L233 417 Q258 389 282 346 L325 269 Q336 248 321 238 Q308 227 290 245 L244 288 L262 131 Q265 109 248 105 Q231 101 224 121 L199 218 L207 62 Q208 39 188 37 Q170 37 166 59 L150 208 L141 82 Q139 60 121 62 Q104 64 104 86 L106 219 L84 131 Q78 111 61 117 Q46 122 50 143 L66 256 Q68 280 62 315 Q50 370 95 416 L100 479 Z";
const faceOutline = "M68 148 C48 60 101 23 180 23 C259 23 312 60 292 148 L284 250 Q274 321 235 353 Q208 383 180 388 Q152 383 125 353 Q86 321 76 250 Z";
const palmHills = [
  ["venus", "金星丘", 212, 329, 26, 39], ["jupiter", "木星丘", 211, 235, 20, 15],
  ["saturn", "土星丘", 164, 225, 19, 13], ["apollo", "太陽丘", 120, 235, 19, 13],
  ["mercury", "水星丘", 79, 245, 17, 13], ["luna", "月丘", 97, 371, 25, 29],
  ["mars1", "一火星丘", 250, 275, 24, 13], ["mars2", "二火星丘", 92, 313, 28, 14],
  ["plain", "明堂", 163, 334, 19, 16],
];
const palmLines = [
  ["life", "生命線", "M229 266 C174 284 171 354 195 411", 211, 403],
  ["head", "智慧線", "M227 271 Q169 276 114 345", 144, 315],
  ["heart", "感情線", "M65 269 Q130 300 198 252", 146, 270],
  ["fate", "事業線", "M169 425 Q155 371 159 299", 158, 401],
  ["sun", "太陽線", "M141 381 Q124 348 121 306", 135, 362],
  ["health", "水星線", "M134 431 Q113 385 76 330", 87, 348],
  ["marriage", "婚姻線", "M78 256 L65 253", 34, 259],
  ["girdle", "金星帶", "M175 242 Q143 273 100 249", 145, 249],
  ["wrist", "手頸線", "M229 441 Q178 456 98 440 M229 458 Q178 470 99 456", 172, 438],
];
const facePalaces = [
  ["yintang", "印堂", 180, 151, 16, 11], ["nosetip", "鼻準", 180, 247, 17, 10],
  ["tianzhai", "田宅", 226, 168, 19, 8], ["leitang", "淚堂", 225, 196, 19, 8],
  ["nupu", "奴僕", 124, 333, 18, 10], ["yuwei", "魚尾", 265, 188, 15, 10],
  ["shangen", "山根", 180, 183, 15, 10], ["yima", "驛馬", 256, 103, 17, 11],
  ["guanlu", "官祿", 180, 115, 17, 10], ["tiancang", "天倉", 248, 133, 17, 10],
  ["riyue", "日月角", 151, 82, 20, 10],
];
const moleDots = [
  ["forehead", [
    ["yintang", 165, 162], ["guanlu", 196, 103], ["brow", 130, 155], ["browtail", 111, 160],
    ["hairline", 211, 65], ["temple", 258, 82],
  ]],
  ["eyes", [
    ["yuwei", 266, 205], ["leitang", 214, 208], ["cheekbone", 262, 225], ["inner-eye", 157, 187],
    ["eyelid", 130, 172], ["cheek", 107, 248],
  ]],
  ["nose-mouth", [
    ["shangen", 175, 201], ["nosetip", 179, 257], ["nostril", 157, 250], ["philtrum", 182, 273],
    ["lip", 181, 293], ["mouthcorner", 222, 295],
  ]],
  ["ear-jaw", [
    ["chin", 181, 355], ["earlobe", 71, 228], ["helix", 61, 164], ["jaw", 239, 330],
    ["tragus", 288, 195], ["earback", 309, 212],
  ]],
];

const defaultPalmGeometry = {
  outline: palmOutline,
  shape: [165, 483],
  fingers: [170, 143],
  thumb: [303, 270],
  mounts: Object.fromEntries(palmHills.map(([region, , ...rest]) => [region, rest])),
  lines: Object.fromEntries(palmLines.map(([region, , ...rest]) => [region, rest])),
};

const PALM_VIEW_W = atlasBox.palm[0];
const mirrorX = (x) => Math.round((PALM_VIEW_W - x) * 10) / 10;
export function mirrorSvgPathX(path, width = PALM_VIEW_W) {
  const tokens = String(path).match(/[MLQCZ]|-?\d+(?:\.\d+)?/g) ?? [];
  const out = [];
  const mx = (v) => String(Math.round((width - Number(v)) * 10) / 10);
  for (let i = 0; i < tokens.length;) {
    const t = tokens[i];
    if (t === "M" || t === "L") {
      out.push(`${t}${mx(tokens[i + 1])} ${tokens[i + 2]}`);
      i += 3;
    } else if (t === "Q") {
      out.push(`Q${mx(tokens[i + 1])} ${tokens[i + 2]} ${mx(tokens[i + 3])} ${tokens[i + 4]}`);
      i += 5;
    } else if (t === "C") {
      out.push(`C${mx(tokens[i + 1])} ${tokens[i + 2]} ${mx(tokens[i + 3])} ${tokens[i + 4]} ${mx(tokens[i + 5])} ${tokens[i + 6]}`);
      i += 7;
    } else if (t === "Z") {
      out.push("Z");
      i += 1;
    } else {
      out.push(t);
      i += 1;
    }
  }
  return out.join(" ");
}

const mirroredPalmCache = new WeakMap();
function palmGeometryForHand(geo, hand) {
  if (hand !== "left") return geo;
  if (!mirroredPalmCache.has(geo)) {
    mirroredPalmCache.set(geo, {
      outline: mirrorSvgPathX(geo.outline),
      shape: [mirrorX(geo.shape[0]), geo.shape[1]],
      fingers: [mirrorX(geo.fingers[0]), geo.fingers[1]],
      thumb: [mirrorX(geo.thumb[0]), geo.thumb[1]],
      mounts: Object.fromEntries(Object.entries(geo.mounts).map(([k, [x, y, rx, ry]]) => [k, [mirrorX(x), y, rx, ry]])),
      lines: Object.fromEntries(Object.entries(geo.lines).map(([k, [d, x, y]]) => [k, [mirrorSvgPathX(d), mirrorX(x), y]])),
    });
  }
  return mirroredPalmCache.get(geo);
}

export function getAlignTemplatePoints(domain, state) {
  const pts = alignTemplates[domain].points;
  if (domain !== "palm" || getPalmHand(state) !== "left") return pts;
  return Object.fromEntries(Object.entries(pts).map(([i, [x, y]]) => [i, [Math.round((PALM_VIEW_W - x) * 100) / 100, y]]));
}
const faceFeatureNames = [["ears", "耳"], ["brows", "眉"], ["eyes", "眼"], ["nose", "鼻"], ["mouth", "口"]];
const defaultFaceGeometry = {
  outline: faceOutline,
  hairline: "M73 113 Q95 70 128 69 Q157 69 180 51 Q203 69 232 69 Q265 70 287 113",
  dividers: [156, 248],
  thirds: [105, 238, 315],
  features: {
    ears: ["M69 150 C38 137 38 178 51 213 Q59 240 78 224 M291 150 C322 137 322 178 309 213 Q301 240 282 224", 43, 197],
    brows: ["M103 153 Q124 143 153 153 M207 153 Q236 143 257 153", 93, 151],
    eyes: ["M106 184 Q131 168 154 185 Q130 198 106 184 M206 185 Q229 168 254 184 Q230 198 206 185", 93, 193],
    nose: ["M172 190 L155 234 Q180 258 205 234 L188 190", 214, 238],
    mouth: ["M145 297 Q166 282 180 290 Q194 282 215 297 Q180 322 145 297 Z M145 297 Q180 303 215 297", 232, 299],
  },
  pupils: [[131, 184], [229, 184]],
  palaces: Object.fromEntries(facePalaces.map(([region, , ...rest]) => [region, rest])),
  moles: Object.fromEntries(moleDots.map(([group, dots]) => [group, Object.fromEntries(dots.map(([id, x, y]) => [id, [x, y]]))])),
};

function renderAtlasBackground(domain, state) {
  const mode = getAtlasBg(state, domain);
  const [vbW, vbH] = atlasBox[domain];
  const clipId = `xf-${domain}-bg-clip`;
  const userPhoto = getUserPhoto(state, domain);
  if (mode === "user" && userPhoto) {
    const adj = getPhotoAdjust(state, domain);
    const clip = `<defs><clipPath id="${clipId}"><rect x="0" y="0" width="${vbW}" height="${vbH}" rx="12"/></clipPath></defs>`;
    if (!adj.w) {
      return `${clip}<image data-xf-user-bg-img data-xf-domain="${domain}" href="${esc(userPhoto)}" x="0" y="0" width="${vbW}" height="${vbH}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>`;
    }
    return `${clip}<g clip-path="url(#${clipId})"><image data-xf-user-bg-img data-xf-domain="${domain}" href="${esc(userPhoto)}" x="0" y="0"
      width="${adj.w}" height="${adj.h}" preserveAspectRatio="none" transform="${photoTransform(domain, adj)}"/></g>`;
  }
  const preset = atlasPresetsByDomain[domain]?.[mode];
  if (!preset?.src) return "";
  const mirrorAttr = domain === "palm" && getPalmHand(state) === "left" ? ` transform="translate(${vbW} 0) scale(-1 1)"` : "";
  return `<defs><clipPath id="${clipId}"><rect x="0" y="0" width="${vbW}" height="${vbH}" rx="12"/></clipPath></defs>
    <g clip-path="url(#${clipId})"><image href="${esc(preset.src)}" x="${preset.x}" y="${preset.y}" width="${preset.w}" height="${preset.h}" preserveAspectRatio="xMidYMid slice"${mirrorAttr}/></g>`;
}

function renderAtlas(domain, focus, { interactive = true, done = new Set(), spot, state } = {}) {
  const target = (region, label, content, alias = region, optionId) => {
    const active = optionId && !spot ? focus === alias : focus === region && (!spot || spot === optionId);
    if (!interactive) return `<g class="${active ? "xf-loc-on" : "xf-loc-off"}">${content}</g>`;
    return `<g role="button" tabindex="0" aria-label="${esc(label)}" aria-pressed="${esc(active)}"
      data-xf-region="${esc(region)}" data-xf-part-region="${esc(alias)}"${optionId ? ` data-xf-option="${esc(optionId)}"` : ""}
      ${done.has(alias) ? 'data-xf-done="true"' : ""}><title>${esc(label)}</title>${content}</g>`;
  };
  const hand = domain === "palm" ? getPalmHand(state) : null;
  const svgLabel = interactive ? `aria-label="${esc(domain === "palm" ? `${palmHandName(hand)}掌圖鑑` : "正面臉型圖鑑")}"` : 'aria-hidden="true"';
  const labelAt = (label, x, y) => `<text x="${esc(x)}" y="${esc(y)}">${esc(label)}</text>`;
  const areas = (entries) => entries.map(([region, label, x, y, rx, ry]) =>
    target(region, label, `<ellipse class="xf-area" cx="${esc(x)}" cy="${esc(y)}" rx="${esc(rx)}" ry="${esc(ry)}"/>${labelAt(label, x, y + 4)}`)).join("");
  const line = (path, kind) => `<path class="xf-hit" d="${esc(path)}"/><path class="xf-${esc(kind)}" d="${esc(path)}"/>`;

  if (domain === "palm") {
    const bgMarkup = interactive ? renderAtlasBackground("palm", state) : "";
    const photoClass = bgMarkup ? ' class="xf-atlas-photo"' : "";
    // 真人手掌底圖與本機照片皆使用與拍照輔助框一致的真人手掌幾何，線條示意沿用預設線稿，並依左右手鏡像
    const mode = getAtlasBg(state, "palm");
    const baseGeo = (bgMarkup && (palmGeometry[mode] ?? alignedGeometry(state, "palm") ?? (mode === "user" ? palmGeometry.palmMale38 : null))) || defaultPalmGeometry;
    const geo = palmGeometryForHand(baseGeo, hand);
    return `<svg viewBox="0 0 355 495"${photoClass} ${svgLabel}>
      ${bgMarkup}
      ${target("shape", "手型", `<path class="xf-outline" d="${esc(geo.outline)}"/>${labelAt("手型", ...geo.shape)}`)}
      ${areas([["fingers", "四指", ...geo.fingers, 25, 17], ["thumb", "拇指", ...geo.thumb, 26, 18]])}
      ${areas(palmHills.map(([region, label]) => [region, label, ...geo.mounts[region]]))}
      ${palmLines.map(([region, label], index) => {
        const [path, x, y] = geo.lines[region];
        return target(region, label, line(path, index < 3 ? "major-line" : "minor-line") + labelAt(label, x, y));
      }).join("")}
    </svg>`;
  }

  const bgMarkup = interactive ? renderAtlasBackground("face", state) : "";
  const photoClass = bgMarkup ? ' class="xf-atlas-photo"' : "";
  // 真人底圖各自有量測過的幾何（tools/gen_face_geometry.py 產生），線條示意與本機照片沿用預設線稿
  const geo = (bgMarkup && (faceGeometry[getAtlasBg(state, "face")] ?? alignedGeometry(state, "face"))) || defaultFaceGeometry;
  const [div1, div2] = geo.dividers;
  const [t1, t2, t3] = geo.thirds;
  return `<svg viewBox="0 0 360 400"${photoClass} ${svgLabel}>
    ${bgMarkup}
    <path class="xf-outline" d="${esc(geo.outline)}"/>
    <path class="xf-feature-line" d="${esc(geo.hairline)}"/>
    <path class="xf-divider" d="M29 ${div1} H331 M29 ${div2} H331"/>
    ${areas([["upper", "上停", 35, t1, 24, 14], ["middle", "中停", 35, t2, 24, 14], ["lower", "下停", 35, t3, 24, 14]])}
    ${faceFeatureNames.map(([region, label]) => {
      const [path, x, y] = geo.features[region];
      return target(region, label, line(path, "feature-line") + labelAt(label, x, y));
    }).join("")}
    ${geo.pupils.map(([x, y]) => `<circle class="xf-pupil" cx="${x}" cy="${y}" r="5"/>`).join("")}
    ${areas(facePalaces.map(([region, label]) => [region, label, ...geo.palaces[region]]))}
    ${moleDots.map(([group, dots]) => dots.map(([id], index) => {
      const region = `mole-${group}`;
      const [x, y] = geo.moles[group][id];
      const [part] = partsByRegion("face", region);
      const label = part.options.find((option) => option.id === id).label;
      return target(index === 0 ? region : `mole-${group}-${id}`, `${label}痣`,
        `<circle class="xf-dot-hit" cx="${esc(x)}" cy="${esc(y)}" r="8"/><circle class="xf-dot" cx="${esc(x)}" cy="${esc(y)}" r="3.5"/>`, region, id);
    }).join("")).join("")}
  </svg>`;
}

function selectedOptions(part, selected) {
  const ids = Array.isArray(selected) ? selected : [selected];
  const eligible = part.select === "one" ? ids.slice(0, 1) : ids;
  return part.options.filter(({ id }) => eligible.includes(id));
}

function renderRefCaps(ref) {
  const items = Array.isArray(ref.items) && ref.items.length ? ref.items : [ref.a, ref.b];
  const cls = items.length > 2 ? "xf-ref-caps xf-ref-caps-multi" : "xf-ref-caps";
  return `<div class="${cls}">${items.map((cap) => `<span>${esc(cap)}</span>`).join("")}</div>`;
}

function renderRefs(domain, part, state) {
  if (!part.refs?.length) return "";
  const userPhoto = getUserPhoto(state, domain);
  return `<div class="xf-refs">${part.refs.map((ref, idx) => `<div class="xf-ref-card">
    <div class="xf-ref-head">
      <strong>參考對照 · ${esc(ref.title)}</strong>
      <button type="button" class="xf-mini-btn" data-xf-zoom="${esc(domain)}:${esc(part.id)}:${idx}">放大檢視</button>
    </div>
    <button type="button" class="xf-ref-img-btn" data-xf-zoom="${esc(domain)}:${esc(part.id)}:${idx}" aria-label="放大檢視 ${esc(ref.title)}">
      <img src="${esc(ref.src)}" alt="${esc(ref.title)}" loading="lazy">
    </button>
    ${renderRefCaps(ref)}
    ${userPhoto ? `<div class="xf-compare-strip">
      <img src="${esc(userPhoto)}" alt="本機上傳照片預覽">
      <small><strong>本機照片比對中</strong>（僅留於瀏覽器本機，未上傳）。對照上方範例圖，直接於下方勾選特徵。</small>
    </div>` : ""}
  </div>`).join("")}</div>`;
}

function renderPart(domain, part, selected, focused, state) {
  const single = part.select === "one";
  const options = single ? [{ id: "", label: "未選／不確定" }, ...part.options] : part.options;
  const active = selected[0]?.id ?? "";
  return `<fieldset class="xf-part" id="xf-part-${esc(part.id)}">
    <legend>${esc(part.name)}</legend><p>${esc(part.where)}</p>
    ${renderRefs(domain, part, state)}
    <div class="xf-options">
      ${options.map(({ id, label }) => `<label class="xf-option"${domain === "face" && id === focused ? ' data-xf-spot="true"' : ""}>
      <input id="xf-option-${esc(part.id)}-${esc(id)}" name="xf-${esc(part.id)}" data-xf-part="${esc(part.id)}"
        type="${single ? "radio" : "checkbox"}" value="${esc(id)}" ${(single ? id === active : selected.some((option) => option.id === id)) ? "checked" : ""}>
      <span>${esc(label)}</span></label>`).join("")}
    </div>
    <div class="xf-explain">
      ${selected.length ? selected.map(({ label, tone, reading }) => `<article>
        <strong>${esc(label)}</strong>
        <span class="xf-tone xf-tone-${esc(tone)}">${esc(toneNames[tone])}</span>
        <p>${esc(reading)}</p>
      </article>`).join("") : '<p class="muted">選一個特徵，解釋會顯示在這裡</p>'}
    </div>
  </fieldset>`;
}

const listRegions = (domain) => [...new Set(listParts(domain).map(({ region }) => region))];
const currentRegion = (state, regions) => {
  const region = state.partRegion ?? state.focus;
  return regions.includes(region) ? region : regions[0];
};

function renderResults({ items, byTopic, disclaimer }) {
  return `<section class="xf-results">
    <p class="xf-disclaimer">${esc(disclaimer)}</p>
    <h4>依部位逐條解讀</h4>
    ${items.length ? `<ul class="xf-readings">${items.map((item) => `<li>
      <strong>${esc(item.partName)} · ${esc(item.label)}</strong>
      <span class="xf-tone xf-tone-${esc(item.tone)}">${esc(toneNames[item.tone])}</span>
      <p>${esc(item.reading)}</p>
    </li>`).join("")}</ul>` : "<p>請選擇至少一項觀察到的特徵，即可查看解讀。</p>"}
    <h4>依主題彙整</h4>
    <div class="xf-topics">${Object.entries(TOPIC_NAMES).map(([key, name]) => `<article>
      <h5>${esc(name)}</h5>
      ${byTopic[key].length ? `<ul>${byTopic[key].map((item) => {
        const summary = item.reading.split("。")[0];
        return `<li><strong>${esc(item.label)}</strong> · ${esc(summary)}。</li>`;
      }).join("")}</ul>` : "<p>尚無相關選擇</p>"}
    </article>`).join("")}</div>
  </section>`;
}

function renderAtlasControls(domain, state) {
  const presets = atlasPresetsByDomain[domain];
  const active = getAtlasBg(state, domain);
  const userPhoto = getUserPhoto(state, domain);
  const hand = domain === "palm" ? getPalmHand(state) : null;
  const handText = palmHandName(hand);
  const photoLabel = domain === "palm" ? `${handText}掌照片` : "正面照片";
  const handSwitch = domain === "palm" ? `<div class="xf-hand-bar" role="group" aria-label="切換左右手">
    <button type="button" data-xf-hand="right" aria-pressed="${hand === "right"}">✋ 右手</button>
    <button type="button" data-xf-hand="left" aria-pressed="${hand === "left"}">🤚 左手</button>
    <small class="xf-hand-hint">慣用手看後天 · 非慣用手看先天</small>
  </div>` : "";
  return `${handSwitch}<div class="xf-atlas-bar" role="group" aria-label="切換${esc(domain === "palm" ? "手相" : "面相")}底圖">
    ${Object.entries(presets).map(([key, { label }]) => `<button type="button" data-xf-bg="${esc(key)}" aria-pressed="${active === key}">${esc(label)}</button>`).join("")}
    ${userPhoto ? `<button type="button" data-xf-bg="user" aria-pressed="${active === "user"}">我的照片</button>` : ""}
  </div>
  <div class="xf-photo-tools">
    <label class="xf-file-label">
      <span>📷 ${userPhoto ? `更換本機${photoLabel}` : `上傳${photoLabel}對照（不上傳）`}</span>
      <input type="file" accept="image/*" data-xf-upload>
    </label>
    <button type="button" class="xf-mini-btn xf-cam-btn" data-xf-camera>🎥 開鏡頭拍攝</button>
    ${userPhoto ? `<button type="button" class="xf-mini-btn xf-measure-btn" data-xf-measure
      ${state.measure?.[domain]?.status === "loading" ? 'aria-disabled="true"' : ""}>✨ 本機自動量測</button>
      <button type="button" class="xf-mini-btn" data-xf-photo-clear>移除照片</button>` : ""}
  </div>
  ${userPhoto && active === "user" ? renderPhotoAdjust(domain, state) : ""}`;
}

function renderLightbox(lightbox) {
  if (!lightbox) return "";
  return `<div class="xf-lightbox" data-xf-lightbox-close role="dialog" aria-modal="true" aria-label="${esc(lightbox.title)}">
    <div class="xf-lightbox-box">
      <div class="xf-lightbox-bar">
        <strong>${esc(lightbox.title)}</strong>
        <button type="button" class="xf-mini-btn" data-xf-lightbox-close>關閉 (Esc)</button>
      </div>
      <img src="${esc(lightbox.src)}" alt="${esc(lightbox.title)}">
      ${renderRefCaps(lightbox)}
    </div>
  </div>`;
}

export function renderXiangfa(state) {
  if (state?.appView === "home") return renderHomeView(state);
  if (state?.appView === "novice") return renderNoviceView(state);
  const { domain, focus } = state;
  const { title, groups, notes, school } = KB[domain];
  const regions = listRegions(domain);
  const focusRegion = currentRegion(state, regions);
  const parts = partsByRegion(domain, focusRegion);
  const [first] = parts;
  const index = regions.indexOf(focusRegion);
  const spot = state.spot ?? (focus?.startsWith(`${focusRegion}-`) ? focus.slice(focusRegion.length + 1) : undefined);
  const selected = new Map();
  const done = new Set();
  for (const part of listParts(domain)) {
    const options = selectedOptions(part, state[domain][part.id]);
    selected.set(part.id, options);
    if (options.length) done.add(part.region);
  }

  return `<section class="xf-panel">
    ${renderAppNav(state)}
    <p>依圖鑑點選部位，對照真人範例圖勾選觀察到的特徵，即可即時查閱傳統相法解讀。</p>
    <div class="xf-controls">
      ${Object.entries(KB).map(([key, kb]) => `<button type="button" data-xf-domain="${esc(key)}" aria-pressed="${key === domain}">${esc(kb.title)}</button>`).join("")}
      <button type="button" data-xf-clear>清除選擇</button>
    </div>
    <div class="xf-grid">
      <figure class="xf-atlas${state.photoDrag && getAtlasBg(state, domain) === "user" && getUserPhoto(state, domain) ? " xf-atlas-dragging" : ""}">
        <figcaption>${esc(title)}圖鑑 · ${domain === "palm" ? `點選${palmHandName(getPalmHand(state))}掌心部位（左右手皆可切換對照）` : "點選臉部宮位，可切換真人標準底圖或本機照片"}</figcaption>
        ${renderAtlasControls(domain, state)}
        ${renderAtlas(domain, spot ? focus : focusRegion, { done, spot, state })}
      </figure>
      <div class="xf-picker">
        <nav class="xf-nav" aria-label="部位導覽">${groups.map((group) => `<div class="xf-nav-row">
          <h4>${esc(group.name)}</h4>
          <div class="xf-chips">${group.parts.map((part) => {
            const count = selected.get(part.id).length;
            return `<button type="button" class="xf-chip" id="xf-chip-${esc(part.id)}"
              data-xf-region="${esc(part.region)}" data-xf-part-region="${esc(part.region)}"
              aria-pressed="${esc(part.region === focusRegion)}">${esc(part.name)}${count ? ` <span class="xf-chip-count">✓${esc(count)}</span>` : ""}</button>`;
          }).join("")}</div>
        </div>`).join("")}</nav>
        <section class="xf-detail" id="xf-detail" aria-labelledby="xf-detail-title">
          <div class="xf-detail-header">
            <div class="xf-detail-meta">
              <span>${esc(title)} › ${esc(first.groupName)}</span>
              <span class="xf-step-badge">步驟 ${index + 1} / ${regions.length}</span>
            </div>
            <h4 id="xf-detail-title" tabindex="-1">${esc(first.name)}</h4>
            <div class="xf-guide-body">
              <div class="xf-locator" aria-hidden="true">${renderAtlas(domain, spot ? focus : focusRegion, { interactive: false, spot, state })}</div>
              <div class="xf-guide-text">
                <div class="xf-guide-label">
                  <span>📍 觀察位置</span>
                  ${domain === "palm" ? `<span class="xf-guide-hand">${esc(palmHandName(getPalmHand(state)))}掌心</span>` : ""}
                </div>
                <p class="xf-guide-where">${esc(first.where)}</p>
                <p class="xf-guide-tip">先對照左側金色標示確認位置，再看下方範例圖勾選特徵。</p>
              </div>
            </div>
          </div>
          ${parts.map((part) => renderPart(domain, part, selected.get(part.id), spot, state)).join("")}
          <div class="xf-steps">
            <button type="button" id="xf-prev" data-xf-step="-1" aria-disabled="${esc(index === 0)}">‹ 上一個部位</button>
            <button type="button" id="xf-next" data-xf-step="1" aria-disabled="${esc(index === regions.length - 1)}">下一個部位 ›</button>
          </div>
        </section>
      </div>
    </div>
    ${renderMeasureCard(domain, state)}
    ${renderResults(readFeatures(domain, state[domain]))}
    <details class="xf-notes" ${state.notesOpen?.[domain] ? "open" : ""}>
      <summary>流派與觀察方式</summary>
      <p>${esc(school)}</p><ul>${notes.map((note) => `<li>${esc(note)}</li>`).join("")}</ul>
    </details>
    ${renderLightbox(state.lightbox)}
  </section>`;
}

function rememberDetails(panel, state) {
  const details = panel?.querySelector(".xf-notes");
  if (!details) return;
  state.notesOpen ??= {};
  state.notesOpen[state.domain] = details.open;
}

function findRefByKey(key) {
  const [domain, partId, idxStr] = String(key).split(":");
  const idx = Number(idxStr);
  for (const group of KB[domain]?.groups ?? []) {
    const part = group.parts.find(({ id }) => id === partId);
    if (part?.refs?.[idx]) return part.refs[idx];
  }
  return null;
}

export function mountXiangfa(output, state) {
  output.innerHTML = renderXiangfa(state);
  const panel = output.querySelector(".xf-panel");
  panel.addEventListener("toggle", (event) => {
    if (output.contains(panel) && event.target.matches(".xf-notes")) rememberDetails(panel, state);
  }, true);
  panel.addEventListener("keydown", (event) => {
    const region = event.target.closest(".xf-atlas [data-xf-region]");
    if (region && [" ", "Enter"].includes(event.key)) {
      event.preventDefault();
      region.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    }
  });
  const atlasTargets = panel.querySelectorAll(".xf-atlas [data-xf-part-region]");
  let hovered;
  let focused;
  for (const type of ["mouseover", "mouseout", "focusin", "focusout"]) {
    panel.addEventListener(type, (event) => {
      const chip = event.target.closest(".xf-chip");
      if (!chip || chip.contains(event.relatedTarget)) return;
      const region = chip.dataset.xfPartRegion;
      if (type === "mouseover" || type === "mouseout") hovered = type === "mouseover" ? region : undefined;
      else focused = type === "focusin" ? region : undefined;
      for (const target of atlasTargets) {
        const alias = target.dataset.xfPartRegion;
        target.classList.toggle("xf-peek", alias === hovered || alias === focused);
      }
    });
  }
}

export function handleXiangfaClick(event, state) {
  if (handleNoviceClick(event, state)) return true;
  if (state.lightbox && (event.target.matches("[data-xf-lightbox-close]") || event.target.closest("button[data-xf-lightbox-close]"))) {
    state.lightbox = null;
    return true;
  }
  const adjButton = event.target.closest("[data-xf-flip], [data-xf-adj-reset], [data-xf-drag]");
  if (adjButton) {
    rememberDetails(adjButton.closest(".xf-panel"), state);
    const adj = getPhotoAdjust(state, state.domain);
    if (adjButton.hasAttribute("data-xf-drag")) state.photoDrag = !state.photoDrag;
    else if (adjButton.hasAttribute("data-xf-flip")) {
      adj.flip = !adj.flip;
      adj.fit = null;
    } else Object.assign(adj, { x: 0, y: 0, scale: 100, rot: 0, flip: false, fit: null });
    return true;
  }
  const apply = event.target.closest("[data-xf-measure-apply]");
  if (apply) {
    if (apply.getAttribute("aria-disabled") === "true") return false;
    const report = measureReport(state.domain, state);
    if (!report) return false;
    rememberDetails(apply.closest(".xf-panel"), state);
    for (const { partId, optionId } of report.suggestions) if (optionId) state[state.domain][partId] = optionId;
    state.measure[state.domain].applied = true;
    return true;
  }
  const control = event.target.closest("[data-xf-domain], [data-xf-clear], [data-xf-region], [data-xf-step], [data-xf-bg], [data-xf-hand], [data-xf-photo-clear], [data-xf-zoom]");
  if (!control || control.getAttribute("aria-disabled") === "true") return false;
  const panel = control.closest(".xf-panel");
  rememberDetails(panel, state);
  const { xfDomain, xfRegion, xfPartRegion, xfStep, xfOption, xfBg, xfHand, xfZoom } = control.dataset;

  if (xfZoom) {
    const ref = findRefByKey(xfZoom);
    if (!ref) return false;
    state.lightbox = ref;
    return true;
  }
  if (xfHand) {
    const nextHand = xfHand === "left" ? "left" : "right";
    if (getPalmHand(state) === nextHand) return false;
    state.palmHand = nextHand;
    if (state.photoAdjust?.palm?.fit) state.photoAdjust.palm.fit = null;
    return true;
  }
  if (xfBg) {
    if (typeof state.atlasBg !== "object" || state.atlasBg === null) {
      state.atlasBg = { ...defaultAtlasBg };
    }
    if (state.atlasBg[state.domain] === xfBg) return false;
    state.atlasBg[state.domain] = xfBg;
    return true;
  }
  if (control.hasAttribute("data-xf-photo-clear")) {
    const prev = getUserPhoto(state, state.domain);
    if (prev && typeof URL !== "undefined" && URL.revokeObjectURL) {
      try { URL.revokeObjectURL(prev); } catch {}
    }
    if (typeof state.userPhoto !== "object" || state.userPhoto === null) state.userPhoto = { face: null, palm: null };
    state.userPhoto[state.domain] = null;
    clearMeasure(state, state.domain);
    resetPhotoAdjust(state, state.domain);
    if (getAtlasBg(state, state.domain) === "user") {
      if (typeof state.atlasBg !== "object" || state.atlasBg === null) state.atlasBg = { ...defaultAtlasBg };
      state.atlasBg[state.domain] = defaultAtlasBg[state.domain];
    }
    return true;
  }

  if (xfDomain) {
    if (state.domain === xfDomain) return false;
    state.domain = xfDomain;
    state.focus = null;
    state.partRegion = null;
    state.spot = undefined;
  } else if (xfRegion || xfStep) {
    const regions = listRegions(state.domain);
    const region = xfStep ? regions[regions.indexOf(currentRegion(state, regions)) + Number(xfStep)] : xfPartRegion;
    state.focus = xfRegion ?? region;
    state.partRegion = region;
    state.spot = xfOption;
    queueMicrotask(() => {
      const document = panel.ownerDocument;
      document.getElementById("xf-detail")?.scrollIntoView({ block: "start", behavior: "smooth" });
      const focusTarget = xfStep ? "xf-detail-title" : (control.id || "xf-detail-title");
      document.getElementById(focusTarget)?.focus({ preventScroll: true });
    });
    return true;
  } else {
    state[state.domain] = {};
  }
  queueMicrotask(() => {
    const selector = xfDomain ? '[data-xf-domain][aria-pressed="true"]' : "[data-xf-clear]";
    panel.ownerDocument.querySelector(selector)?.focus({ preventScroll: true });
  });
  return true;
}

export function handleXiangfaChange(event, state) {
  const upload = event.target.closest("input[data-xf-upload]");
  if (upload) {
    const file = upload.files?.[0];
    if (!file) return false;
    const panel = upload.closest(".xf-panel");
    rememberDetails(panel, state);
    const targetDomain = upload.dataset.nvPhotoDomain || state.domain;
    setUserPhoto(state, targetDomain, URL.createObjectURL(file));
    return true;
  }

  if (event.target.closest("input[data-xf-hairline]")) return true;
  if (event.target.closest("input[data-xf-adj]")) return false;

  const input = event.target.closest("input[data-xf-part]");
  if (!input) return false;
  const panel = input.closest(".xf-panel");
  rememberDetails(panel, state);
  const selections = state[state.domain];
  const part = input.dataset.xfPart;
  if (input.type === "checkbox") {
    const selected = new Set([selections[part]].flat().filter(Boolean));
    if (input.checked) selected.add(input.value);
    else selected.delete(input.value);
    if (selected.size) selections[part] = [...selected];
    else delete selections[part];
  } else if (input.value) {
    selections[part] = input.value;
  } else {
    delete selections[part];
  }
  queueMicrotask(() => panel.ownerDocument.getElementById(input.id)?.focus({ preventScroll: true }));
  return true;
}

export function handleXiangfaInput(event, state) {
  const hairline = event.target.closest("input[data-xf-hairline]");
  if (hairline) {
    const job = state.measure?.[state.domain];
    if (!job || job.status !== "done") return false;
    job.hairlineY = Number(hairline.value);
    updateThirdsInPlace(hairline.closest(".xf-measure"), state);
    return false;
  }
  const adjInput = event.target.closest("input[data-xf-adj]");
  if (!adjInput) return false;
  const key = adjInput.dataset.xfAdj;
  if (key === "keystone") return false; // 梯形校正需重繪影像，放開滑桿（change）時才處理
  const adj = getPhotoAdjust(state, state.domain);
  adj[key] = Number(adjInput.value) || 0;
  refreshPhotoTransform(adjInput.closest(".xf-atlas"), state);
  return false;
}

// ───────────────────────── 本機量測建議卡 ─────────────────────────
import { measureFace, measureHand, thirdsFromLines, thirdsLines, toPixels } from "./measure.mjs";

/** 照片更換或移除時清掉舊量測與其暫存影像 */
export function clearMeasure(state, domain) {
  state.measure ??= { face: null, palm: null };
  const prev = state.measure[domain];
  if (prev?.photo && typeof URL !== "undefined" && URL.revokeObjectURL) {
    try { URL.revokeObjectURL(prev.photo); } catch {}
  }
  state.measure[domain] = null;
}

/** 寫入本機照片（上傳或鏡頭拍攝）並切換底圖為「我的照片」 */
export function setUserPhoto(state, domain, url) {
  if (typeof state.userPhoto !== "object" || state.userPhoto === null) state.userPhoto = { face: null, palm: null };
  const prev = state.userPhoto[domain];
  if (prev && prev !== url && typeof URL !== "undefined" && URL.revokeObjectURL) {
    try { URL.revokeObjectURL(prev); } catch {}
  }
  state.userPhoto[domain] = url;
  clearMeasure(state, domain);
  if (typeof state.atlasBg !== "object" || state.atlasBg === null) state.atlasBg = { ...defaultAtlasBg };
  state.atlasBg[domain] = "user";
  resetPhotoAdjust(state, domain);
}

function measureReport(domain, state) {
  const job = state.measure?.[domain];
  if (job?.status !== "done") return null;
  const size = { width: job.width, height: job.height };
  return domain === "face"
    ? measureFace(job.landmarks, { ...size, hairlineY: job.hairlineY })
    : measureHand(job.landmarks, { ...size, label: job.label });
}

const findPart = (domain, partId) => listParts(domain).find(({ id }) => id === partId);
const optionLabel = (part, optionId) => part?.options.find(({ id }) => id === optionId)?.label ?? "";
const currentChoice = (state, domain, partId) => [state[domain]?.[partId]].flat()[0];

function renderSuggestionRow(domain, state, { partId, optionId, value, note }) {
  const part = findPart(domain, partId);
  const current = currentChoice(state, domain, partId);
  const status = !optionId ? "" : current === optionId ? '<small class="xf-m-same">✓ 已勾選</small>'
    : current ? `<small class="xf-m-diff">目前勾選：${esc(optionLabel(part, current))}</small>` : "";
  return `<tr data-xf-m-row="${esc(partId)}">
    <th scope="row">${esc(part?.name ?? partId)}</th>
    <td data-xf-m-value>${esc(value)}</td>
    <td data-xf-m-sugg>${optionId ? `<strong>${esc(optionLabel(part, optionId))}</strong>` : `<span class="muted">${esc(note ?? "無明顯特徵")}</span>`} ${status}</td>
  </tr>`;
}

function faceOverlay(job, report) {
  const lines = thirdsLines(toPixels(job.landmarks, job.width, job.height), { hairlineY: job.hairlineY });
  const { rollDeg } = report.pose;
  const pts = toPixels(job.landmarks, job.width, job.height);
  const ox = (pts[33].x + pts[133].x + pts[263].x + pts[362].x) / 4;
  const oy = (pts[33].y + pts[133].y + pts[263].y + pts[362].y) / 4;
  const names = ["髮際", "眉心", "鼻底", "下巴"];
  const stroke = Math.max(2, job.width / 260);
  const font = Math.max(14, job.width / 34);
  const min = Math.max(0, Math.round(lines.y1 - (lines.y3 - lines.y1) * 0.95));
  const max = Math.round(lines.y1 - (lines.y3 - lines.y1) * 0.2);
  return `<div class="xf-m-photo">
    <svg viewBox="0 0 ${job.width} ${job.height}" role="img" aria-label="三停參考線">
      <image href="${esc(job.photo)}" x="0" y="0" width="${job.width}" height="${job.height}"/>
      <g transform="rotate(${rollDeg} ${ox.toFixed(1)} ${oy.toFixed(1)})" style="font-size:${font.toFixed(0)}px">
        ${[lines.y0, lines.y1, lines.y2, lines.y3].map((y, i) => `<line data-xf-m-line="${i}" x1="0" x2="${job.width}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}"
          class="${i === 0 ? "xf-m-hair" : "xf-m-line"}" stroke-width="${stroke.toFixed(1)}"/>
          <text data-xf-m-label="${i}" x="${(job.width * 0.02).toFixed(0)}" y="${(y - stroke * 2).toFixed(1)}">${names[i]}</text>`).join("")}
      </g>
    </svg>
    <label class="xf-m-slider">髮際線微調（瀏海或額高誤差時拖動）
      <input type="range" data-xf-hairline min="${min}" max="${max}" step="1" value="${Math.round(Math.min(max, Math.max(min, lines.y0)))}">
    </label>
  </div>`;
}

const HAND_DOTS = [0, 5, 8, 9, 12, 13, 16];
function handOverlay(job) {
  const pts = toPixels(job.landmarks, job.width, job.height);
  const r = Math.max(4, job.width / 120);
  const seg = (a, b) => `<line x1="${pts[a].x.toFixed(1)}" y1="${pts[a].y.toFixed(1)}" x2="${pts[b].x.toFixed(1)}" y2="${pts[b].y.toFixed(1)}"/>`;
  return `<div class="xf-m-photo">
    <svg viewBox="0 0 ${job.width} ${job.height}" role="img" aria-label="手部量測點">
      <image href="${esc(job.photo)}" x="0" y="0" width="${job.width}" height="${job.height}"/>
      <g class="xf-m-hand" stroke-width="${(r / 2).toFixed(1)}">
        ${seg(0, 9)}${[[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16]].map((f) => f.slice(1).map((b, i) => seg(f[i], b)).join("")).join("")}
        ${HAND_DOTS.map((i) => `<circle cx="${pts[i].x.toFixed(1)}" cy="${pts[i].y.toFixed(1)}" r="${r.toFixed(1)}"/>`).join("")}
      </g>
    </svg>
  </div>`;
}

export function renderMeasureCard(domain, state) {
  const job = state.measure?.[domain];
  if (!job || !getUserPhoto(state, domain)) return "";
  const head = `<h4>✨ 本機量測建議卡</h4>`;
  if (job.status === "loading") {
    return `<section class="xf-measure" aria-live="polite">${head}
      <p class="muted">正在本機載入模型並量測……首次使用需從本站下載約 ${domain === "face" ? "18" : "22"} MB 模型，之後在本次瀏覽中直接重用。照片不會上傳。</p></section>`;
  }
  if (job.status === "error") {
    return `<section class="xf-measure" aria-live="polite">${head}<p class="xf-m-warn">${esc(job.message)}</p></section>`;
  }
  const report = measureReport(domain, state);
  const warnings = [];
  if (domain === "face" && !report.pose.ok) {
    warnings.push(`照片略偏斜，建議正視鏡頭重拍會更準（傾斜 ${Math.abs(report.pose.rollDeg)}°、左右臉寬比 ${report.pose.yawRatio}）。`);
  }
  if (domain === "palm") {
    const expectedHand = getPalmHand(state);
    if (report.hand.side !== expectedHand) {
      const detectedName = palmHandName(report.hand.side);
      const expectedName = palmHandName(expectedHand);
      warnings.push(`偵測到${detectedName}，與目前圖鑑（${expectedName}）不同；可點上方切換為「${detectedName}」對照（慣用手看後天、非慣用手看先天）。`);
    }
  }
  const pending = report.suggestions.filter(({ partId, optionId }) => optionId && currentChoice(state, domain, partId) !== optionId);
  return `<section class="xf-measure" aria-live="polite">
    ${warnings.map((text) => `<p class="xf-m-warn">⚠️ ${esc(text)}</p>`).join("")}
    ${head}
    <div class="xf-m-body">
      ${domain === "face" ? faceOverlay(job, report) : handOverlay(job)}
      <div class="xf-m-table">
        <table>
          <thead><tr><th scope="col">部位</th><th scope="col">量測數值</th><th scope="col">系統建議</th></tr></thead>
          <tbody>${report.suggestions.map((item) => renderSuggestionRow(domain, state, item)).join("")}</tbody>
        </table>
        ${domain === "palm" ? `<p class="muted">判定為${report.hand.side === "right" ? "右手" : "左手"}（${report.hand.source === "handedness" ? "MediaPipe 左右手判斷" : "依手指方向推估"}）</p>` : ""}
        <p class="muted">幾何比例僅供參考；${domain === "face" ? "氣色、紋理" : "掌紋深淺、紋理"}請搭配右側 A/B 範例圖以人眼判讀。量測只在本機瀏覽器運算，照片不會上傳。</p>
        <button type="button" class="xf-m-apply" data-xf-measure-apply ${pending.length ? "" : 'aria-disabled="true"'}>
          ${pending.length ? `一鍵套用建議勾選（${pending.length} 項）` : "建議已全部套用"}</button>
      </div>
    </div>
  </section>`;
}

/** 髮際線微調時就地更新參考線與三停數字，避免重繪打斷拖動 */
function updateThirdsInPlace(card, state) {
  const job = state.measure?.face;
  if (!card || !job) return;
  const lines = thirdsLines(toPixels(job.landmarks, job.width, job.height), { hairlineY: job.hairlineY });
  const result = thirdsFromLines(lines);
  const stroke = Math.max(2, job.width / 260);
  for (const node of card.querySelectorAll('[data-xf-m-line="0"]')) {
    node.setAttribute("y1", lines.y0.toFixed(1));
    node.setAttribute("y2", lines.y0.toFixed(1));
  }
  card.querySelector('[data-xf-m-label="0"]')?.setAttribute("y", (lines.y0 - stroke * 2).toFixed(1));
  const row = card.querySelector('[data-xf-m-row="thirds-ratio"]');
  if (row) {
    row.querySelector("[data-xf-m-value]").textContent = `上 ${result.upper}%／中 ${result.middle}%／下 ${result.lower}%`;
    const strong = row.querySelector("[data-xf-m-sugg] strong");
    if (strong) strong.textContent = optionLabel(findPart("face", "thirds-ratio"), result.optionId);
  }
}

// ───────────────────────── 本機照片調整與自動對齊 ─────────────────────────
import alignTemplates from "./align-templates.json";

const newAdjust = () => ({ w: 0, h: 0, x: 0, y: 0, scale: 100, rot: 0, flip: false, keystone: 0, fit: null, original: null, align: null });

export function getPhotoAdjust(state, domain) {
  if (typeof state.photoAdjust !== "object" || state.photoAdjust === null) state.photoAdjust = { face: null, palm: null };
  state.photoAdjust[domain] ??= newAdjust();
  return state.photoAdjust[domain];
}

export function resetPhotoAdjust(state, domain) {
  const prev = state.photoAdjust?.[domain];
  if (prev?.original && prev.original !== state.userPhoto?.[domain] && typeof URL !== "undefined" && URL.revokeObjectURL) {
    try { URL.revokeObjectURL(prev.original); } catch {}
  }
  getPhotoAdjust(state, domain);
  state.photoAdjust[domain] = newAdjust();
}

const fmt = (v) => String(Math.round(v * 1000) / 1000);

/**
 * 照片在圖鑑中的 SVG transform：手動調整（以圖鑑中心平移、旋轉、縮放）∘ 基準擺放 ∘ 左右翻轉。
 * 基準擺放為自動對齊結果，未對齊時以「填滿圖鑑、置中」擺放。
 */
export function photoTransform(domain, adj) {
  const [vbW, vbH] = atlasBox[domain];
  const cx = vbW / 2;
  const cy = vbH / 2;
  let base;
  if (adj.fit) base = `matrix(${adj.fit.matrix.map(fmt).join(" ")})`;
  else {
    const s = Math.max(vbW / adj.w, vbH / adj.h);
    base = `translate(${fmt((vbW - adj.w * s) / 2)} ${fmt((vbH - adj.h * s) / 2)}) scale(${fmt(s)})`;
  }
  const flip = (adj.fit ? adj.fit.flip : adj.flip) ? ` translate(${adj.w} 0) scale(-1 1)` : "";
  return `translate(${fmt(cx + adj.x)} ${fmt(cy + adj.y)}) rotate(${fmt(adj.rot)}) scale(${fmt(adj.scale / 100)}) translate(${-cx} ${-cy}) ${base}${flip}`;
}

/** 自動對齊後，圖鑑改用範本底圖量測好的對齊幾何 */
function alignedGeometry(state, domain) {
  const adj = state.photoAdjust?.[domain];
  if (!adj?.fit || getAtlasBg(state, domain) !== "user") return null;
  const preset = alignTemplates[domain].preset;
  return domain === "face" ? faceGeometry[preset] : palmGeometry[preset];
}

export function refreshPhotoTransform(atlas, state) {
  const img = atlas?.querySelector("image[data-xf-user-bg-img]");
  const adj = getPhotoAdjust(state, state.domain);
  if (img && adj.w) img.setAttribute("transform", photoTransform(state.domain, adj));
  for (const input of atlas?.querySelectorAll("input[data-xf-adj]") ?? []) {
    const key = input.dataset.xfAdj;
    if (key !== "keystone" && input.ownerDocument.activeElement !== input) input.value = String(adj[key]);
    const out = input.parentElement?.querySelector("output");
    if (out) out.textContent = adjLabel(key, adj[key]);
  }
}

const adjLabel = (key, value) => (key === "scale" ? `${value}%` : key === "rot" ? `${value}°` : String(value));

function renderPhotoAdjust(domain, state) {
  const adj = getPhotoAdjust(state, domain);
  const align = adj.align;
  const slider = (key, label, min, max, step = 1) => `<label><span>${label}</span>
    <input type="range" min="${min}" max="${max}" step="${step}" value="${esc(adj[key])}" data-xf-adj="${key}">
    <output>${esc(adjLabel(key, adj[key]))}</output></label>`;
  const alignNote = align?.status === "loading" ? "正在本機偵測並對齊……"
    : align?.status === "error" ? align.message
    : adj.fit ? `已自動對齊${adj.fit.flip ? "（已左右翻轉以配合圖鑑方向）" : ""}，圖鑑線條已改用對齊範本；可再用下方滑桿微調。`
    : "可先按「自動對齊」，再用滑桿或拖曳微調。";
  return `<div class="xf-adjust">
    <div class="xf-adjust-bar">
      <button type="button" class="xf-mini-btn xf-measure-btn" data-xf-align ${align?.status === "loading" ? 'aria-disabled="true"' : ""}>✨ 自動對齊</button>
      <button type="button" class="xf-mini-btn" data-xf-drag aria-pressed="${esc(Boolean(state.photoDrag))}">✋ 拖曳移動照片</button>
      <button type="button" class="xf-mini-btn" data-xf-flip aria-pressed="${esc(Boolean(adj.fit ? adj.fit.flip : adj.flip))}">⇋ 左右翻轉</button>
      <button type="button" class="xf-mini-btn" data-xf-adj-reset>↺ 重設位置</button>
    </div>
    <p class="xf-adjust-note${align?.status === "error" ? " xf-m-warn" : ""}" aria-live="polite">${esc(alignNote)}</p>
    <div class="xf-adjust-grid">
      ${slider("x", "左右", -180, 180)}
      ${slider("y", "上下", -220, 220)}
      ${slider("scale", "縮放", 50, 250)}
      ${slider("rot", "旋轉", -45, 45, 0.5)}
      ${slider("keystone", "梯形", -40, 40)}
    </div>
    <small class="muted">梯形：往右拉讓照片上方變寬（修正由下往上仰拍），往左拉讓上方變窄。</small>
  </div>`;
}
