import {
  KB, NOVICE_RATINGS, NOVICE_TOPICS, buildNoviceReport, getNoviceQuestions, listParts,
} from "./engine.mjs";
import { measureFace, measureHand } from "./measure.mjs";
import faceGeometry from "./face-geometry.json";
import palmGeometry from "./palm-geometry.json";

const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (ch) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[ch]);

const DOMAIN_LABELS = { palm: "手相", face: "面相" };
const STEP_TITLES = [
  "", "① 選範圍", "② 選主題", "③ 選模式", "④ 取得資料", "⑤ 觀察問答", "⑥ 結果報告",
];

export function createNoviceState() {
  return {
    step: 1,
    domains: ["palm", "face"],
    topics: ["personality", "love", "career", "wealth"],
    mode: "quick",
    qIndex: 0,
    skipped: { palm: {}, face: {} },
    returnToReport: false,
    unansweredOnly: false,
    reportScope: "current",
  };
}

export function ensureNovice(state) {
  if (!state.novice) state.novice = createNoviceState();
  state.novice.skipped ??= { palm: {}, face: {} };
  state.novice.skipped.palm ??= {};
  state.novice.skipped.face ??= {};
  state.novice.unansweredOnly = Boolean(state.novice.unansweredOnly);
  if (state.novice.reportScope !== "all") state.novice.reportScope = "current";
  return state.novice;
}

function isPartAnswered(state, domain, partId) {
  const val = state[domain]?.[partId];
  return Array.isArray(val) ? val.length > 0 : Boolean(val);
}

function countAnswered(state) {
  const palm = Object.keys(state.palm || {}).filter((id) => isPartAnswered(state, "palm", id)).length;
  const face = Object.keys(state.face || {}).filter((id) => isPartAnswered(state, "face", id)).length;
  return { palm, face, total: palm + face };
}

/** 由量測工作（capture.mjs runMeasure 的結果）即時算出建議；未完成時回傳 null */
function measuredReport(state, domain) {
  const job = state.measure?.[domain];
  if (job?.status !== "done" || !job.landmarks?.length) return null;
  const size = { width: job.width, height: job.height };
  return domain === "face"
    ? measureFace(job.landmarks, { ...size, hairlineY: job.hairlineY })
    : measureHand(job.landmarks, { ...size, label: job.label });
}

/** 從 state.measure 抽出已量測建議選項 { palm: { partId: optionId }, face: { ... } } */
export function extractMeasuredMap(state) {
  const out = { palm: {}, face: {} };
  for (const domain of ["palm", "face"]) {
    const suggestions = measuredReport(state, domain)?.suggestions ?? [];
    for (const { partId, optionId } of suggestions) {
      if (partId && optionId) out[domain][partId] = optionId;
    }
  }
  return out;
}

/** 取得目前設定下的問答清單（含自動量測跳過） */
export function currentQuestionSet(state) {
  const nv = ensureNovice(state);
  return getNoviceQuestions({
    domains: nv.domains,
    topics: nv.topics,
    mode: nv.mode,
    measured: extractMeasuredMap(state),
  });
}

/** 頂部導覽切換列（首頁／看手面相新手／進階學習圖鑑） */
export function renderAppNav(state) {
  const view = state.appView || "atlas";
  const backToReport = view === "atlas" && state.novice?.returnToReport;
  return `<nav class="nv-topbar" aria-label="功能模式">
    <button type="button" data-nv-view="home" aria-pressed="${esc(view === "home")}">🏠 首頁</button>
    <button type="button" data-nv-view="novice" aria-pressed="${esc(view === "novice")}">👀 看手面相（新手）</button>
    <button type="button" data-nv-view="atlas" aria-pressed="${esc(view === "atlas")}">📚 進階學習（圖鑑）</button>
    ${backToReport ? `<button type="button" class="nv-back-report" data-nv-back-report="true">← 返回新手報告</button>` : ""}
  </nav>`;
}

/** 首頁：雙入口卡片（👀 看手面相新手 / 📚 進階學習） */
export function renderHomeView(state) {
  const counts = countAnswered(state);
  const resumeBanner = counts.total > 0 ? `<div class="nv-resume-banner">
    <div class="nv-resume-info">
      <strong>💾 偵測到本機觀察紀錄（已填手相 ${counts.palm} 項・面相 ${counts.face} 項）</strong>
      <span class="muted">你的作答已自動記憶於此瀏覽器，可直接查看通盤報告或繼續補答。</span>
    </div>
    <div class="nv-resume-actions">
      <button type="button" class="nv-btn-primary" data-nv-resume="report">🌐 查看通盤報告 →</button>
      <button type="button" data-nv-resume="continue">繼續上次進度</button>
      <button type="button" class="xf-mini-btn" data-nv-restart="true">清空紀錄</button>
    </div>
  </div>` : "";

  return `<section class="xf-panel nv-home" aria-label="首頁入口">
    ${renderAppNav(state)}
    <div class="nv-hero">
      <h2>想從哪一種方式開始？</h2>
      <p class="muted">所有照片與選項都在你的瀏覽器本機運算與記憶，不會上傳任何個人資料。</p>
    </div>
    ${resumeBanner}
    <div class="nv-entry-grid">
      <article class="nv-entry-card nv-entry-primary">
        <div class="nv-entry-icon" aria-hidden="true">👀</div>
        <h3>看手面相（新手）</h3>
        <p>挑選你想了解的主題（如個性、感情、事業、財運），跟著圖卡一步步比對，30 秒到 2 分鐘就能拿到白話總結與實用建議。</p>
        <ul class="nv-entry-list">
          <li>支援 10 大生活主題自由複選</li>
          <li>可選「⚡ 快速看」或「🔍 完整看」</li>
          <li>拍照可先自動量測跳過部分題目</li>
        </ul>
        <button type="button" class="nv-btn-primary" data-nv-start="true">開始看手面相 →</button>
      </article>
      <article class="nv-entry-card">
        <div class="nv-entry-icon" aria-hidden="true">📚</div>
        <h3>進階學習（圖鑑）</h3>
        <p>完整互動式手相 27 部位與面相 25 部位圖鑑，適合想逐一對照古籍條文、自由探索每個特徵的人。</p>
        <ul class="nv-entry-list">
          <li>手相：手型、指型、三大線、輔助線、掌丘</li>
          <li>面相：三停、五官、十二宮、痣相</li>
          <li>附實拍疊圖對齊與本機比例量測</li>
        </ul>
        <button type="button" data-nv-view="atlas">進入進階圖鑑 →</button>
      </article>
    </div>
  </section>`;
}

function renderStepper(step) {
  return `<ol class="nv-stepper" aria-label="新手流程步驟">
    ${[1, 2, 3, 4, 5, 6].map((n) => `
      <li class="${n === step ? "is-active" : (n < step ? "is-done" : "")}">
        <button type="button" data-nv-goto="${n}" ${n > step && n !== 6 ? "" : ""}>${esc(STEP_TITLES[n])}</button>
      </li>`).join("")}
  </ol>`;
}

function renderStep1(nv) {
  const scope = nv.domains.length === 2 ? "both" : nv.domains[0];
  const opts = [
    ["palm", "✋ 只看手相", "從手型、掌紋與掌丘觀察性格與傾向"],
    ["face", "🙂 只看面相", "從三停、五官與十二宮觀察氣質與運勢"],
    ["both", "✋🙂 兩個都看（推薦）", "手面交叉印證，報告更立體完整"],
  ];
  return `<div class="nv-card">
    <h3>① 選擇觀察範圍</h3>
    <p class="muted">先決定這次要看手相、面相，還是兩個一起看。</p>
    <div class="nv-choice-grid">
      ${opts.map(([val, title, desc]) => `
        <button type="button" class="nv-choice" data-nv-scope="${val}" aria-pressed="${esc(scope === val)}">
          <strong>${esc(title)}</strong>
          <span>${esc(desc)}</span>
        </button>`).join("")}
    </div>
    <div class="nv-actions">
      <button type="button" data-nv-view="home">← 回首頁</button>
      <button type="button" class="nv-btn-primary" data-nv-step="2">下一步：選主題 →</button>
    </div>
  </div>`;
}

function renderStep2(nv) {
  const selected = new Set(nv.topics);
  const allSelected = selected.size === Object.keys(NOVICE_TOPICS).length;
  return `<div class="nv-card">
    <div class="nv-head-row">
      <div>
        <h3>② 選擇想了解的主題（可複選）</h3>
        <p class="muted">已選 ${selected.size} 個主題，挑你最在意的 1～4 個或全部一起看都可以。</p>
      </div>
      <div class="nv-mini-actions">
        <button type="button" class="xf-mini-btn" data-nv-topics-all="${esc(!allSelected)}">${allSelected ? "只留預設 4 項" : "全選 10 主題"}</button>
      </div>
    </div>
    <div class="nv-topic-grid">
      ${Object.entries(NOVICE_TOPICS).map(([key, name]) => `
        <button type="button" class="nv-topic-chip" data-nv-topic="${esc(key)}" aria-pressed="${esc(selected.has(key))}">
          ${esc(name)}
        </button>`).join("")}
    </div>
    <div class="nv-actions">
      <button type="button" data-nv-step="1">← 上一步</button>
      <button type="button" class="nv-btn-primary" data-nv-step="3" aria-disabled="${esc(selected.size === 0)}">下一步：選模式 →</button>
    </div>
  </div>`;
}

function renderStep3(state, nv) {
  const measured = extractMeasuredMap(state);
  const quickSet = getNoviceQuestions({ domains: nv.domains, topics: nv.topics, mode: "quick", measured });
  const fullSet = getNoviceQuestions({ domains: nv.domains, topics: nv.topics, mode: "full", measured });
  return `<div class="nv-card">
    <h3>③ 選擇觀察模式</h3>
    <p class="muted">依你的時間挑選精簡或完整版本，隨時都能在報告中補看。</p>
    <div class="nv-choice-grid nv-choice-2">
      <button type="button" class="nv-choice" data-nv-mode="quick" aria-pressed="${esc(nv.mode === "quick")}">
        <strong>⚡ 快速看（推薦新手）</strong>
        <span>每個主題只問最關鍵的 3～5 個特徵，目前設定共 ${quickSet.totalParts} 題。</span>
      </button>
      <button type="button" class="nv-choice" data-nv-mode="full" aria-pressed="${esc(nv.mode === "full")}">
        <strong>🔍 完整看</strong>
        <span>涵蓋選定主題的全部相關部位（含細紋與痣相），目前設定共 ${fullSet.totalParts} 題。</span>
      </button>
    </div>
    <div class="nv-actions">
      <button type="button" data-nv-step="2">← 上一步</button>
      <button type="button" class="nv-btn-primary" data-nv-step="4">下一步：取得資料 →</button>
    </div>
  </div>`;
}

function renderStep4(state, nv) {
  const measured = extractMeasuredMap(state);
  const qSet = currentQuestionSet(state);
  const domainCards = nv.domains.map((domain) => {
    const photo = typeof state.userPhoto === "object" ? state.userPhoto?.[domain] : null;
    const mState = state.measure?.[domain];
    const autoCount = Object.keys(measured[domain]).length;
    const busy = mState?.status === "loading";
    const statusText = busy
      ? "正在本機量測中，請稍候…"
      : mState?.status === "error"
        ? `量測失敗：${mState.message}`
        : autoCount > 0
          ? `✅ 已自動量測 ${autoCount} 項特徵（問答時將自動帶入並跳過）`
          : photo
            ? "已取得照片，點「自動量測」即可先填比例特徵。"
            : "尚未拍照，可開啟相機、上傳照片，或直接跳過進入問答。";
    return `<div class="nv-photo-card">
      <div class="nv-photo-head">
        <strong>${domain === "palm" ? "✋ 手相照片" : "🙂 面相照片"}</strong>
        <span class="muted">${esc(statusText)}</span>
      </div>
      ${photo ? `<img class="nv-photo-thumb" src="${esc(photo)}" alt="${esc(DOMAIN_LABELS[domain])}照片預覽">` : ""}
      <div class="nv-photo-btns">
        <button type="button" class="xf-cam-btn" data-xf-camera="true" data-nv-photo-domain="${domain}">📷 開啟相機拍照</button>
        <label class="xf-file-label">📁 上傳照片<input type="file" accept="image/*" data-xf-upload="true" data-nv-photo-domain="${domain}"></label>
        ${photo ? `<button type="button" class="xf-measure-btn" data-xf-measure="true" data-nv-photo-domain="${domain}" aria-disabled="${esc(busy)}">📐 自動量測</button>` : ""}
      </div>
    </div>`;
  }).join("");

  return `<div class="nv-card">
    <h3>④ 取得資料（可選拍照）</h3>
    <p class="muted">拍照能先用本機模型自動量測三停比例、印堂、田宅、掌指比例等項目，幫你省下幾題；不想拍照也能直接看對照圖問答。</p>
    <div class="nv-photo-grid">${domainCards}</div>
    ${qSet.autoFilled.length ? `<p class="nv-auto-banner">🎉 目前已由照片自動完成 <strong>${qSet.autoFilled.length}</strong> 題，接下來只需回答 <strong>${qSet.questions.length}</strong> 題。</p>` : ""}
    <div class="nv-actions">
      <button type="button" data-nv-step="3">← 上一步</button>
      <button type="button" class="nv-btn-primary" data-nv-begin-qa="true">${qSet.questions.length ? `開始問答（共 ${qSet.questions.length} 題）→` : "直接查看結果報告 →"}</button>
    </div>
  </div>`;
}

const PALM_MINI_META = {
  shape: { label: "五行手型", hint: "右上角高亮：整體手掌與手指輪廓" },
  fingers: { label: "四指區", hint: "右上角高亮：四指長度與指縫區" },
  thumb: { label: "大拇指", hint: "右上角高亮：左側大拇指粗細與角度" },
  life: { label: "生命線", hint: "右上角高亮：環繞拇指根部之「生命線」" },
  head: { label: "智慧線", hint: "右上角高亮：掌心中段橫向之「智慧線」" },
  heart: { label: "感情線", hint: "右上角高亮：四指下方橫向之「感情線」" },
  fate: { label: "事業線", hint: "右上角高亮：掌心中央縱向之「事業線」" },
  sun: { label: "太陽線", hint: "右上角高亮：無名指下方縱向之「太陽線」" },
  health: { label: "健康線", hint: "右上角高亮：掌底斜向小指根之「健康線」" },
  marriage: { label: "婚姻線", hint: "右上角高亮：小指下方外側之「婚姻線」" },
  girdle: { label: "金星帶", hint: "右上角高亮：感情線上方弧形之「金星帶」" },
  wrist: { label: "手頸線", hint: "右上角高亮：手腕內側橫向之「手頸線」" },
  venus: { label: "金星丘", hint: "右上角高亮：拇指根部隆起之「金星丘」" },
  jupiter: { label: "木星丘", hint: "右上角高亮：食指正下方之「木星丘」" },
  saturn: { label: "土星丘", hint: "右上角高亮：中指正下方之「土星丘」" },
  apollo: { label: "太陽丘", hint: "右上角高亮：無名指下方之「太陽丘」" },
  mercury: { label: "水星丘", hint: "右上角高亮：小指正下方之「水星丘」" },
  luna: { label: "月丘", hint: "右上角高亮：掌底外側靠手腕之「月丘」" },
  mars1: { label: "第一火星丘", hint: "右上角高亮：虎口內側之「第一火星丘」" },
  mars2: { label: "第二火星丘", hint: "右上角高亮：小指與月丘間之「第二火星丘」" },
  plain: { label: "掌心明堂", hint: "右上角高亮：手掌正中央之「明堂」" },
};

const FACE_MINI_META = {
  upper: { label: "上停額區", hint: "右上角高亮：髮際至眉間之「上停」" },
  middle: { label: "中停眉鼻", hint: "右上角高亮：眉間至鼻準之「中停」" },
  lower: { label: "下停口頷", hint: "右上角高亮：鼻下至下巴之「下停」" },
  ears: { label: "耳朵", hint: "右上角高亮：臉部兩側之「耳（采聽官）」" },
  brows: { label: "眉毛", hint: "右上角高亮：雙眼上方之「眉（保壽官）」" },
  eyes: { label: "雙眼", hint: "右上角高亮：眼眶與眼神之「眼（監察官）」" },
  nose: { label: "鼻子", hint: "右上角高亮：臉部中央之「鼻（審辨官）」" },
  mouth: { label: "口唇", hint: "右上角高亮：唇形與嘴角之「口（出納官）」" },
  yintang: { label: "印堂", hint: "右上角高亮：兩眉正中央之「命宮（印堂）」" },
  nosetip: { label: "鼻準", hint: "右上角高亮：鼻頭與鼻翼之「財帛宮」" },
  tianzhai: { label: "田宅宮", hint: "右上角高亮：眉眼之間之「田宅宮」" },
  leitang: { label: "淚堂", hint: "右上角高亮：下眼瞼臥蠶之「男女宮（淚堂）」" },
  nupu: { label: "奴僕宮", hint: "右上角高亮：下巴兩側腮骨之「奴僕宮」" },
  yuwei: { label: "魚尾奸門", hint: "右上角高亮：眼尾至太陽穴之「妻妾宮」" },
  shangen: { label: "山根", hint: "右上角高亮：兩眼之間鼻樑根部之「疾厄宮」" },
  yima: { label: "驛馬", hint: "右上角高亮：兩側額角之「遷移宮（驛馬）」" },
  guanlu: { label: "官祿宮", hint: "右上角高亮：額頭正中央之「官祿宮」" },
  tiancang: { label: "天倉", hint: "右上角高亮：眉尾上方之「福德宮（天倉）」" },
  riyue: { label: "日月角", hint: "右上角高亮：額頭兩側上方之「父母宮」" },
  "mole-forehead": { label: "額眉痣區", hint: "右上角高亮：額頭與眉周之「痣點位置」" },
  "mole-eyes": { label: "眼周顴部", hint: "右上角高亮：眼周與顴骨之「痣點位置」" },
  "mole-nose-mouth": { label: "鼻口痣區", hint: "右上角高亮：鼻唇周圍之「痣點位置」" },
  "mole-ear-jaw": { label: "耳頷痣區", hint: "右上角高亮：耳部與下頜之「痣點位置」" },
};

const SYMMETRIC_PALACES = new Set(["tianzhai", "leitang", "nupu", "yuwei", "yima", "tiancang", "riyue"]);

/** 產生題目頁右上角之手掌／面相定位小圖 SVG 與提示文字 */
function renderQuestionMiniMap(q) {
  if (q.domain === "palm") {
    const g = palmGeometry.palmMale38;
    const isSimian = q.partId === "simian";
    const reg = q.region || "";
    const meta = isSimian
      ? { label: "斷掌紋", hint: "右上角高亮：橫貫掌心一條之「斷掌」" }
      : (PALM_MINI_META[reg] || { label: "手相", hint: `右上角高亮：${q.partName}` });

    const baseLines = ["life", "head", "heart"]
      .filter((k) => !isSimian && k !== reg)
      .map((k) => `<path d="${g.lines[k][0]}" fill="none" stroke="#4e5f7c" stroke-width="5.5" stroke-linecap="round" opacity="0.55" />`)
      .join("");

    let activeSvg = "";
    let outlineStroke = "#4c5d7a";
    let outlineCls = "";
    if (isSimian) {
      activeSvg = `<path d="M250 246 L72 260" fill="none" stroke="#f2cb79" stroke-width="13" stroke-linecap="round" class="nv-mm-active" />`;
    } else if (g.lines[reg]) {
      activeSvg = `<path d="${g.lines[reg][0]}" fill="none" stroke="#f2cb79" stroke-width="13" stroke-linecap="round" class="nv-mm-active" />`;
    } else if (g.mounts[reg]) {
      const [cx, cy, rx, ry] = g.mounts[reg];
      activeSvg = `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="rgba(242,203,121,0.34)" stroke="#f2cb79" stroke-width="6.5" class="nv-mm-active" />`;
    } else if (reg === "shape") {
      outlineStroke = "#f2cb79";
      outlineCls = ' class="nv-mm-active"';
    } else if (reg === "fingers") {
      activeSvg = `<rect x="74" y="14" width="174" height="176" rx="34" fill="rgba(242,203,121,0.22)" stroke="#f2cb79" stroke-width="6.5" class="nv-mm-active" />`;
    } else if (reg === "thumb") {
      activeSvg = `<ellipse cx="304" cy="252" rx="36" ry="68" transform="rotate(24 304 252)" fill="rgba(242,203,121,0.28)" stroke="#f2cb79" stroke-width="6.5" class="nv-mm-active" />`;
    }

    const svgHtml = `<svg viewBox="52 10 300 412" class="nv-mm-palm" aria-hidden="true">
      <g transform="translate(404, 0) scale(-1, 1)">
        <path d="${g.outline}" fill="#1d283b" stroke="${outlineStroke}" stroke-width="6.5" stroke-linejoin="round"${outlineCls} />
        ${baseLines}
        ${activeSvg}
      </g>
    </svg>`;
    return { svgHtml, label: meta.label, hint: meta.hint };
  }

  // 面相定位小圖（使用 male38 向量輪廓）
  const g = faceGeometry.male38;
  const reg = q.region || "";
  const isThirdsRatio = q.partId === "thirds-ratio";
  const meta = isThirdsRatio
    ? { label: "三停比例", hint: "右上角高亮：額頭・中臉・下巴三停分界" }
    : (FACE_MINI_META[reg] || { label: "面相", hint: `右上角高亮：${q.partName}` });

  const baseFeatures = ["ears", "brows", "eyes", "nose", "mouth"]
    .filter((k) => k !== reg)
    .map((k) => `<path d="${g.features[k][0]}" fill="none" stroke="#4e5f7c" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" opacity="0.58" />`)
    .join("");

  const [y1, y2] = g.dividers;
  let activeSvg = "";
  if (isThirdsRatio) {
    activeSvg = `<g class="nv-mm-active">
      <line x1="92" y1="${y1}" x2="274" y2="${y1}" stroke="#f2cb79" stroke-width="5.5" stroke-dasharray="10 6" />
      <line x1="92" y1="${y2}" x2="274" y2="${y2}" stroke="#f2cb79" stroke-width="5.5" stroke-dasharray="10 6" />
    </g>`;
  } else if (reg === "upper" || reg === "middle" || reg === "lower") {
    const bandY = reg === "upper" ? 80 : reg === "middle" ? y1 : y2;
    const bandH = reg === "upper" ? (y1 - 80) : reg === "middle" ? (y2 - y1) : (332 - y2);
    activeSvg = `<g clip-path="url(#nv-face-clip)" class="nv-mm-active">
      <rect x="85" y="${bandY}" width="196" height="${bandH}" fill="rgba(242,203,121,0.34)" />
      <line x1="85" y1="${bandY}" x2="281" y2="${bandY}" stroke="#f2cb79" stroke-width="4.5" />
      <line x1="85" y1="${bandY + bandH}" x2="281" y2="${bandY + bandH}" stroke="#f2cb79" stroke-width="4.5" />
    </g>`;
  } else if (g.features[reg]) {
    activeSvg = `<path d="${g.features[reg][0]}" fill="none" stroke="#f2cb79" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" class="nv-mm-active" />`;
  } else if (g.palaces[reg]) {
    const [cx, cy, rx, ry] = g.palaces[reg];
    const mirror = SYMMETRIC_PALACES.has(reg)
      ? `<ellipse cx="${(367 - cx).toFixed(1)}" cy="${cy}" rx="${rx}" ry="${ry}" fill="rgba(242,203,121,0.38)" stroke="#f2cb79" stroke-width="4.5" />`
      : "";
    activeSvg = `<g class="nv-mm-active">
      <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="rgba(242,203,121,0.38)" stroke="#f2cb79" stroke-width="4.5" />
      ${mirror}
    </g>`;
  } else if (reg.startsWith("mole-")) {
    const moleKey = reg.slice(5);
    const pts = Object.values(g.moles[moleKey] || {});
    activeSvg = `<g class="nv-mm-active">${pts.map(([x, y]) =>
      `<circle cx="${x}" cy="${y}" r="6.5" fill="#f2cb79" stroke="#101826" stroke-width="2" />`
    ).join("")}</g>`;
  }

  const svgHtml = `<svg viewBox="60 72 246 266" class="nv-mm-face" aria-hidden="true">
    <defs><clipPath id="nv-face-clip"><path d="${g.outline}" /></clipPath></defs>
    <path d="${g.outline}" fill="#1d283b" stroke="#4c5d7a" stroke-width="4.5" stroke-linejoin="round" />
    ${baseFeatures}
    ${activeSvg}
  </svg>`;
  return { svgHtml, label: meta.label, hint: meta.hint };
}

function activeStep5Questions(state, nv) {
  const all = currentQuestionSet(state).questions;
  const pending = all.filter((q) => !isPartAnswered(state, q.domain, q.partId));
  const list = (nv.unansweredOnly && pending.length > 0) ? pending : all;
  return { all, pending, list, answeredCount: all.length - pending.length };
}

function renderStep5(state, nv) {
  const { all, pending, list, answeredCount } = activeStep5Questions(state, nv);
  if (!all.length || (nv.unansweredOnly && !pending.length)) {
    nv.unansweredOnly = false;
    return renderStep6(state, nv);
  }

  const total = list.length;
  const idx = Math.max(0, Math.min(nv.qIndex, total - 1));
  nv.qIndex = idx;
  const q = list[idx];
  const currentSel = state[q.domain]?.[q.partId];
  const selectedSet = new Set(Array.isArray(currentSel) ? currentSel : (currentSel ? [currentSel] : []));
  const isSkipped = Boolean(nv.skipped[q.domain]?.[q.partId]);
  const pct = Math.round(((idx + 1) / total) * 100);
  const ref = q.ref;
  const isMulti = q.mode === "multi" || q.select === "many";
  const showFilterBar = answeredCount > 0 && pending.length > 0;
  const filterBarHtml = showFilterBar ? `<div class="nv-qa-filter-row">
    <span class="muted">目前進度：已作答 ${answeredCount} / ${all.length} 題（尚有 ${pending.length} 題未答）</span>
    <span class="nv-mini-actions">
      <button type="button" class="xf-mini-btn" data-nv-toggle-unanswered="true" aria-pressed="${esc(nv.unansweredOnly)}">
        ${nv.unansweredOnly ? `顯示全部（${all.length} 題）` : `只補未答（${pending.length} 題）`}
      </button>
      <button type="button" class="xf-mini-btn" data-nv-step="6">直接看報告 →</button>
    </span>
  </div>` : "";

  const refHtml = ref ? `<div class="nv-ref-box">
    <img src="${esc(ref.src)}" alt="${esc(ref.title)}" loading="lazy">
    ${ref.a && ref.b ? `<div class="nv-ref-ab"><span><strong>左 A：</strong>${esc(ref.a.replace(/^左\s*A[：:]\s*/, ""))}</span><span><strong>右 B：</strong>${esc(ref.b.replace(/^右\s*B[：:]\s*/, ""))}</span></div>` : ""}
    ${Array.isArray(ref.items) ? `<div class="nv-ref-items">${ref.items.map((it) => `<span>${esc(it)}</span>`).join("")}</div>` : ""}
  </div>` : "";

  const choicesHtml = q.choices.map((c) => {
    const active = selectedSet.has(c.optionId);
    return `<button type="button" class="nv-q-btn" data-nv-answer="${esc(c.optionId)}" data-nv-q-domain="${esc(q.domain)}" data-nv-q-part="${esc(q.partId)}" data-nv-q-multi="${esc(isMulti)}" aria-pressed="${esc(active)}">
      ${esc(c.label)}
    </button>`;
  }).join("");

  const mini = renderQuestionMiniMap(q);

  return `<div class="nv-card nv-qa-card">
    <div class="nv-progress-row">
      <span class="xf-step-badge">${esc(DOMAIN_LABELS[q.domain])} · ${nv.unansweredOnly ? "補答 " : ""}第 ${idx + 1} / ${total} 題</span>
      <span class="muted">對應主題：${esc(q.relevantTopics.map((t) => NOVICE_TOPICS[t]).join("、"))}</span>
    </div>
    <div class="nv-progress-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
      <div style="width:${pct}%"></div>
    </div>
    ${filterBarHtml}
    <div class="nv-qa-head">
      <div class="nv-qa-head-text">
        <div>
          <h3>${esc(q.partName)}</h3>
          <p class="nv-prompt">${esc(q.prompt)}</p>
        </div>
        <div class="nv-qa-hint"><span class="nv-qa-hint-dot" aria-hidden="true"></span><span>${esc(mini.hint)}</span></div>
      </div>
      <div class="nv-minimap" title="目前觀察位置：${esc(mini.label)}">
        ${mini.svgHtml}
        <span class="nv-minimap-label">${esc(mini.label)}</span>
      </div>
    </div>
    ${refHtml}
    <div class="nv-q-choices ${q.mode === "ab" ? "nv-q-ab" : "nv-q-cards"}">
      ${choicesHtml}
    </div>
    <div class="nv-skip-row">
      <button type="button" class="nv-skip-btn" data-nv-skip="true" data-nv-q-domain="${esc(q.domain)}" data-nv-q-part="${esc(q.partId)}" aria-pressed="${esc(isSkipped)}">
        看不出來，先跳過 →
      </button>
    </div>
    <div class="nv-actions">
      <button type="button" data-nv-q-nav="${idx === 0 ? "back-step4" : idx - 1}">${idx === 0 ? "← 回上一步" : "‹ 上一題"}</button>
      ${idx < total - 1
        ? `<button type="button" class="nv-btn-primary" data-nv-q-nav="${idx + 1}">${isMulti ? "選好了，下一題 ›" : "下一題 ›"}</button>`
        : `<button type="button" class="nv-btn-primary" data-nv-step="6">完成，查看結果報告 →</button>`}
    </div>
  </div>`;
}

function renderStep6(state, nv) {
  const isAllScope = nv.reportScope === "all";
  const allTopicKeys = Object.keys(NOVICE_TOPICS);
  const measured = extractMeasuredMap(state);
  const counts = countAnswered(state);

  const report = buildNoviceReport({
    domains: isAllScope ? ["palm", "face"] : nv.domains,
    topics: isAllScope ? allTopicKeys : nv.topics,
    mode: isAllScope ? "full" : nv.mode,
    selections: { palm: state.palm, face: state.face },
    skipped: nv.skipped,
    measured,
  });

  const { answeredParts, totalTargetParts, autoMeasuredCount, skippedCount } = report.completeness;

  // 擴充觀察快捷按鈕（保留已填答案，增量補答）
  const expandBtns = [];
  if (!nv.domains.includes("face")) {
    expandBtns.push(`<button type="button" class="nv-expand-btn" data-nv-expand="add-face">＋ 加測面相（合併報告）</button>`);
  }
  if (!nv.domains.includes("palm")) {
    expandBtns.push(`<button type="button" class="nv-expand-btn" data-nv-expand="add-palm">＋ 加測手相（合併報告）</button>`);
  }
  if (nv.topics.length < allTopicKeys.length) {
    expandBtns.push(`<button type="button" class="nv-expand-btn" data-nv-expand="more-topics">＋ 加看其他主題</button>`);
  }
  if (nv.mode === "quick") {
    expandBtns.push(`<button type="button" class="nv-expand-btn" data-nv-expand="upgrade-full">🔍 升級完整版（只補新題）</button>`);
  }
  const expandBarHtml = expandBtns.length ? `<div class="nv-expand-bar">
    <span class="nv-expand-title">想看更多？既有回答都會保留：</span>
    <div class="nv-expand-btns">${expandBtns.join("")}</div>
  </div>` : "";

  const scopeSwitchHtml = `<div class="nv-scope-switch" role="tablist" aria-label="報告檢視範圍">
    <button type="button" role="tab" data-nv-report-scope="current" aria-selected="${esc(!isAllScope)}" aria-pressed="${esc(!isAllScope)}">
      本次聚焦（${nv.domains.map((d) => DOMAIN_LABELS[d]).join("＋")}・${nv.topics.length} 主題）
    </button>
    <button type="button" role="tab" data-nv-report-scope="all" aria-selected="${esc(isAllScope)}" aria-pressed="${esc(isAllScope)}">
      🌐 通盤總覽（整合已填手相 ${counts.palm}＋面相 ${counts.face} 項・全 10 主題）
    </button>
  </div>`;

  const overviewHtml = report.overview.map((o) => `
    <div class="nv-ov-pill nv-rating-${esc(o.rating)}">
      <span class="nv-ov-icon" aria-hidden="true">${esc(o.ratingIcon)}</span>
      <strong>${esc(o.name)}</strong>
      <span class="nv-ov-tag">${esc(o.ratingLabel)}${o.completeness === "partial" ? "（初步）" : ""}</span>
      ${o.conflictBadge ? `<small class="nv-ov-conflict">${esc(o.conflictBadge)}</small>` : ""}
    </div>`).join("");

  const highlightsHtml = report.highlights.map((line) => `<li>${esc(line)}</li>`).join("");

  const topicDetailsHtml = report.topicReports.map((tr) => `
    <details class="nv-topic-report nv-border-${esc(tr.rating)}" ${tr.completeness !== "empty" ? "open" : ""}>
      <summary>
        <span class="nv-tr-title">${esc(tr.ratingIcon)} ${esc(tr.name)}</span>
        <span class="nv-tr-badges">
          <span class="nv-tr-rating nv-rating-${esc(tr.rating)}">${esc(tr.ratingLabel)}</span>
          ${tr.conflictBadge ? `<span class="nv-tr-conflict">${esc(tr.conflictBadge)}</span>` : ""}
          ${tr.completeness === "partial" ? `<span class="nv-tr-partial">覆蓋 ${tr.coverage}%（初步參考）</span>` : ""}
        </span>
      </summary>
      <div class="nv-tr-body">
        <p class="nv-tr-summary">${esc(tr.summary)}</p>
        ${tr.note ? `<p class="nv-tr-note">💡 ${esc(tr.note)}</p>` : ""}
        ${tr.items.length ? `<ul class="nv-evidence-list">
          ${tr.items.map((item) => `<li>
            <div class="nv-ev-head">
              <strong>${esc(DOMAIN_LABELS[item.domain])} · ${esc(item.partName)}：${esc(item.label)}</strong>
              <span class="nv-ev-meta">
                <span class="nv-ev-tag nv-rating-${esc(item.rating)}">${esc(NOVICE_RATINGS[item.rating].icon)} ${esc(NOVICE_RATINGS[item.rating].label)}</span>
                ${item.source === "auto" ? `<span class="nv-ev-auto">📷 自動量測</span>` : ""}
                <button type="button" class="xf-mini-btn nv-why-btn" data-nv-why="${esc(item.domain)}:${esc(item.partId)}">為什麼？</button>
              </span>
            </div>
            <p>${esc(item.summary)}</p>
            ${item.advice ? `<p class="nv-ev-advice">✨ 小建議：${esc(item.advice)}</p>` : ""}
          </li>`).join("")}
        </ul>` : ""}
        ${tr.skippedParts.length ? `<div class="nv-tr-skipped">
          <span>尚未判斷：${tr.skippedParts.map((sp) => `
            <button type="button" class="xf-mini-btn" data-nv-reanswer="${esc(sp.domain)}:${esc(sp.partId)}">補答「${esc(sp.partName)}」</button>
          `).join(" ")}</span>
        </div>` : ""}
      </div>
    </details>`).join("");

  const skippedBlock = report.skippedItems.length ? `<section class="nv-skipped-box">
    <h4>⚪ 尚未判斷的部位（共 ${report.skippedItems.length} 項）</h4>
    <p class="muted">這些部位剛才先跳過了，沒有計入評分；隨時可以點選回去補答，報告會即時更新。</p>
    <div class="nv-skipped-chips">
      ${report.skippedItems.map((s) => `
        <button type="button" class="xf-mini-btn" data-nv-reanswer="${esc(s.domain)}:${esc(s.partId)}">
          補答：${esc(DOMAIN_LABELS[s.domain])} · ${esc(s.partName)}
        </button>`).join("")}
    </div>
  </section>` : "";

  return `<div class="nv-report">
    <div class="nv-card">
      ${scopeSwitchHtml}
      <div class="nv-head-row">
        <div>
          <h3>⑥ ${isAllScope ? "通盤手面相整合報告" : "你的手面相觀察報告"}</h3>
          <p class="muted">${isAllScope ? "已整合本機所有已填寫的手相與面相觀察，" : ""}本次涵蓋 ${answeredParts} / ${totalTargetParts} 項觀察${autoMeasuredCount ? `（含 ${autoMeasuredCount} 項照片自動量測）` : ""}${skippedCount ? `，略過 ${skippedCount} 項` : ""}。</p>
        </div>
        <div class="nv-mini-actions">
          <button type="button" class="xf-mini-btn" data-nv-step="5">修改回答</button>
          <button type="button" class="xf-mini-btn" data-nv-restart="true">🗑 清空紀錄重測</button>
        </div>
      </div>
      ${expandBarHtml}
      <div class="nv-overview-grid">${overviewHtml}</div>
      <div class="nv-highlights">
        <h4>✨ 白話總結</h4>
        <ul>${highlightsHtml}</ul>
      </div>
    </div>

    <div class="nv-topic-list">${topicDetailsHtml}</div>
    ${skippedBlock}
    <p class="xf-disclaimer">${esc(report.disclaimer)}</p>
  </div>`;
}

/** 渲染新手模式完整畫面 */
export function renderNoviceView(state) {
  const nv = ensureNovice(state);
  let body = "";
  if (nv.step === 1) body = renderStep1(nv);
  else if (nv.step === 2) body = renderStep2(nv);
  else if (nv.step === 3) body = renderStep3(state, nv);
  else if (nv.step === 4) body = renderStep4(state, nv);
  else if (nv.step === 5) body = renderStep5(state, nv);
  else body = renderStep6(state, nv);

  return `<section class="xf-panel nv-shell" aria-label="看手面相新手流程">
    ${renderAppNav(state)}
    ${renderStepper(nv.step)}
    ${body}
  </section>`;
}

/** 處理首頁與新手流程的所有點擊事件，回傳 true 代表狀態有變需要重新渲染 */
export function handleNoviceClick(event, state) {
  const nv = ensureNovice(state);

  const viewBtn = event.target.closest("[data-nv-view]");
  if (viewBtn) {
    const nextView = viewBtn.dataset.nvView;
    if (["home", "novice", "atlas"].includes(nextView)) {
      state.appView = nextView;
      if (nextView !== "atlas") nv.returnToReport = false;
      return true;
    }
  }

  if (event.target.closest("[data-nv-start]")) {
    state.appView = "novice";
    nv.step = 1;
    nv.returnToReport = false;
    return true;
  }

  if (event.target.closest("[data-nv-back-report]")) {
    state.appView = "novice";
    nv.step = 6;
    nv.returnToReport = false;
    return true;
  }

  const resumeBtn = event.target.closest("[data-nv-resume]");
  if (resumeBtn) {
    const mode = resumeBtn.dataset.nvResume;
    state.appView = "novice";
    nv.returnToReport = false;
    if (mode === "report") {
      nv.reportScope = "all";
      nv.step = 6;
    } else if (nv.step < 1 || nv.step > 6) {
      nv.step = 5;
    }
    return true;
  }

  if (event.target.closest("[data-nv-restart]")) {
    const counts = countAnswered(state);
    if (counts.total > 0 && typeof window !== "undefined" && typeof window.confirm === "function") {
      if (!window.confirm(`確定要清空已記憶的 ${counts.total} 項手面相觀察紀錄並重新開始嗎？`)) {
        return false;
      }
    }
    state.palm = {};
    state.face = {};
    state.novice = createNoviceState();
    state.appView = "novice";
    return true;
  }

  const reportScopeBtn = event.target.closest("[data-nv-report-scope]");
  if (reportScopeBtn) {
    nv.reportScope = reportScopeBtn.dataset.nvReportScope === "all" ? "all" : "current";
    return true;
  }

  const expandBtn = event.target.closest("[data-nv-expand]");
  if (expandBtn) {
    const act = expandBtn.dataset.nvExpand;
    if (act === "add-face") {
      if (!nv.domains.includes("face")) nv.domains = [...nv.domains, "face"];
      nv.unansweredOnly = true;
      nv.qIndex = 0;
      nv.reportScope = "current";
      const { pending } = activeStep5Questions(state, nv);
      nv.step = pending.length ? 5 : 6;
      return true;
    }
    if (act === "add-palm") {
      if (!nv.domains.includes("palm")) nv.domains = ["palm", ...nv.domains];
      nv.unansweredOnly = true;
      nv.qIndex = 0;
      nv.reportScope = "current";
      const { pending } = activeStep5Questions(state, nv);
      nv.step = pending.length ? 5 : 6;
      return true;
    }
    if (act === "more-topics") {
      nv.unansweredOnly = true;
      nv.step = 2;
      return true;
    }
    if (act === "upgrade-full") {
      nv.mode = "full";
      nv.unansweredOnly = true;
      nv.qIndex = 0;
      nv.reportScope = "current";
      const { pending } = activeStep5Questions(state, nv);
      nv.step = pending.length ? 5 : 6;
      return true;
    }
  }

  if (event.target.closest("[data-nv-toggle-unanswered]")) {
    nv.unansweredOnly = !nv.unansweredOnly;
    nv.qIndex = 0;
    return true;
  }

  const scopeBtn = event.target.closest("[data-nv-scope]");
  if (scopeBtn) {
    const v = scopeBtn.dataset.nvScope;
    nv.domains = v === "both" ? ["palm", "face"] : [v];
    nv.qIndex = 0;
    return true;
  }

  const topicBtn = event.target.closest("[data-nv-topic]");
  if (topicBtn) {
    const key = topicBtn.dataset.nvTopic;
    const set = new Set(nv.topics);
    if (set.has(key)) set.delete(key);
    else set.add(key);
    nv.topics = Object.keys(NOVICE_TOPICS).filter((t) => set.has(t));
    nv.qIndex = 0;
    return true;
  }

  const allTopicsBtn = event.target.closest("[data-nv-topics-all]");
  if (allTopicsBtn) {
    const selectAll = allTopicsBtn.dataset.nvTopicsAll === "true";
    nv.topics = selectAll ? Object.keys(NOVICE_TOPICS) : ["personality", "love", "career", "wealth"];
    nv.qIndex = 0;
    return true;
  }

  const modeBtn = event.target.closest("[data-nv-mode]");
  if (modeBtn) {
    nv.mode = modeBtn.dataset.nvMode === "full" ? "full" : "quick";
    nv.qIndex = 0;
    return true;
  }

  const gotoBtn = event.target.closest("[data-nv-goto]");
  if (gotoBtn) {
    const target = Number(gotoBtn.dataset.nvGoto);
    if (target >= 1 && target <= 6) {
      if (target >= 3 && nv.topics.length === 0) return false;
      nv.step = target;
      return true;
    }
  }

  const stepBtn = event.target.closest("[data-nv-step]");
  if (stepBtn && stepBtn.getAttribute("aria-disabled") !== "true") {
    nv.step = Number(stepBtn.dataset.nvStep) || 1;
    return true;
  }

  if (event.target.closest("[data-nv-begin-qa]")) {
    const { all, pending } = activeStep5Questions(state, nv);
    if (!all.length) {
      nv.step = 6;
      return true;
    }
    if (nv.unansweredOnly && !pending.length) {
      nv.unansweredOnly = false;
      nv.step = 6;
      return true;
    }
    if (!nv.unansweredOnly && pending.length > 0 && pending.length < all.length) {
      // 保留完整清單但自動定位到第一題尚未作答的題目
      nv.qIndex = all.findIndex((q) => !isPartAnswered(state, q.domain, q.partId));
    } else {
      nv.qIndex = 0;
    }
    nv.step = 5;
    return true;
  }

  const ansBtn = event.target.closest("[data-nv-answer]");
  if (ansBtn) {
    const { nvAnswer: optId, nvQDomain: domain, nvQPart: partId, nvQMulti: isMultiStr } = ansBtn.dataset;
    const isMulti = isMultiStr === "true";
    delete nv.skipped[domain][partId];
    if (isMulti) {
      const cur = new Set([state[domain][partId]].flat().filter(Boolean));
      if (cur.has(optId)) cur.delete(optId);
      else cur.add(optId);
      if (cur.size) state[domain][partId] = [...cur];
      else delete state[domain][partId];
      return true;
    }
    state[domain][partId] = optId;
    // 單選題點選後自動前進下一題（增量補答模式下，該題會自動移出待答清單）
    const { pending, list } = activeStep5Questions(state, nv);
    if (nv.unansweredOnly) {
      if (!pending.length) {
        nv.unansweredOnly = false;
        nv.step = 6;
      } else if (nv.qIndex >= pending.length) {
        nv.qIndex = pending.length - 1;
      }
    } else if (nv.qIndex < list.length - 1) {
      nv.qIndex++;
    } else {
      nv.step = 6;
    }
    return true;
  }

  const skipBtn = event.target.closest("[data-nv-skip]");
  if (skipBtn) {
    const { nvQDomain: domain, nvQPart: partId } = skipBtn.dataset;
    delete state[domain][partId];
    nv.skipped[domain][partId] = true;
    const { list } = activeStep5Questions(state, nv);
    if (nv.qIndex < list.length - 1) nv.qIndex++;
    else {
      nv.unansweredOnly = false;
      nv.step = 6;
    }
    return true;
  }

  const navBtn = event.target.closest("[data-nv-q-nav]");
  if (navBtn) {
    const val = navBtn.dataset.nvQNav;
    if (val === "back-step4") nv.step = 4;
    else nv.qIndex = Math.max(0, Number(val) || 0);
    return true;
  }

  // 「為什麼？」→ 跳轉進階學習對應部位並保留返回報告按鈕
  const whyBtn = event.target.closest("[data-nv-why]");
  if (whyBtn) {
    const [domain, partId] = String(whyBtn.dataset.nvWhy).split(":");
    const part = listParts(domain).find((p) => p.id === partId);
    if (!part) return false;
    state.domain = domain;
    state.focus = part.region;
    state.partRegion = part.region;
    state.spot = undefined;
    state.appView = "atlas";
    nv.returnToReport = true;
    return true;
  }

  // 報告中的「補答」→ 自動納入範圍並直接跳回該題
  const reanswerBtn = event.target.closest("[data-nv-reanswer]");
  if (reanswerBtn) {
    const [domain, partId] = String(reanswerBtn.dataset.nvReanswer).split(":");
    delete nv.skipped[domain][partId];
    if (!nv.domains.includes(domain)) nv.domains = [...nv.domains, domain];
    nv.unansweredOnly = false;
    let qSet = currentQuestionSet(state);
    let targetIdx = qSet.questions.findIndex((q) => q.domain === domain && q.partId === partId);
    if (targetIdx < 0) {
      // 若該題屬於完整版或其他主題，自動擴充範圍確保能定位到該題
      nv.mode = "full";
      nv.topics = Object.keys(NOVICE_TOPICS);
      qSet = currentQuestionSet(state);
      targetIdx = qSet.questions.findIndex((q) => q.domain === domain && q.partId === partId);
    }
    if (targetIdx >= 0) {
      nv.qIndex = targetIdx;
      nv.step = 5;
      return true;
    }
  }

  return false;
}
