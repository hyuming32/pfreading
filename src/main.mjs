import {
  xiangfaState, mountXiangfa, handleXiangfaClick, handleXiangfaChange, handleXiangfaInput, setUserPhoto,
  getPalmHand, getPhotoAdjust, refreshPhotoTransform,
} from "./ui.mjs";
import { applyKeystone, ensurePhotoSize, openCamera, runAutoAlign, runMeasure } from "./capture.mjs";

const STORAGE_KEY = "pfreading.v1.state";

function loadSavedState(target) {
  try {
    const raw = window.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved && typeof saved === "object") {
      if (saved.palm && typeof saved.palm === "object") target.palm = saved.palm;
      if (saved.face && typeof saved.face === "object") target.face = saved.face;
      if (saved.palmHand === "left" || saved.palmHand === "right") target.palmHand = saved.palmHand;
      if (saved.novice && typeof saved.novice === "object") {
        target.novice = { ...target.novice, ...saved.novice };
        target.novice.skipped = {
          palm: { ...(saved.novice.skipped?.palm || {}) },
          face: { ...(saved.novice.skipped?.face || {}) },
        };
      }
    }
  } catch { /* 無痕模式或儲存格式異常時忽略 */ }
}

function saveState(target) {
  try {
    const payload = {
      palm: target.palm || {},
      face: target.face || {},
      palmHand: target.palmHand || "right",
      novice: target.novice ? {
        step: target.novice.step,
        domains: target.novice.domains,
        topics: target.novice.topics,
        mode: target.novice.mode,
        qIndex: target.novice.qIndex,
        skipped: target.novice.skipped,
        reportScope: target.novice.reportScope || "current",
        unansweredOnly: Boolean(target.novice.unansweredOnly),
      } : null,
    };
    window.localStorage?.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch { /* 容量不足或禁用儲存時忽略 */ }
}

const state = xiangfaState;
loadSavedState(state);
state.appView = "home";
const app = document.querySelector("#app");
const render = () => {
  saveState(state);
  mountXiangfa(app, state);
  ensurePhotoSize(state, "palm", render);
  ensurePhotoSize(state, "face", render);
};
app.addEventListener("click", (event) => {
  const camera = event.target.closest("[data-xf-camera]");
  if (camera) {
    const targetDomain = camera.dataset.nvPhotoDomain || state.domain;
    openCamera(targetDomain, {
      hand: getPalmHand(state),
      opener: camera,
      onPhoto: (domain, url, { hand } = {}) => {
        if (domain === "palm" && (hand === "left" || hand === "right")) state.palmHand = hand;
        setUserPhoto(state, domain, url);
        render();
      },
    });
    return;
  }
  const measure = event.target.closest("[data-xf-measure]");
  if (measure) {
    const targetDomain = measure.dataset.nvPhotoDomain || state.domain;
    if (measure.getAttribute("aria-disabled") !== "true") runMeasure(state, targetDomain, render);
    return;
  }
  const align = event.target.closest("[data-xf-align]");
  if (align) {
    if (align.getAttribute("aria-disabled") !== "true") runAutoAlign(state, state.domain, render);
    return;
  }
  if (handleXiangfaClick(event, state)) render();
});
app.addEventListener("change", (event) => {
  const keystone = event.target.closest('input[data-xf-adj="keystone"]');
  if (keystone) {
    applyKeystone(state, state.domain, Number(keystone.value) || 0, render);
    return;
  }
  if (handleXiangfaChange(event, state)) render();
});
app.addEventListener("input", (event) => { if (handleXiangfaInput(event, state)) render(); });

// 「拖曳移動照片」開啟時，在圖鑑上拖曳即可平移照片
let drag = null;
app.addEventListener("pointerdown", (event) => {
  const svg = event.target.closest(".xf-atlas-dragging svg");
  if (!svg || event.button !== 0) return;
  const adj = getPhotoAdjust(state, state.domain);
  const unit = svg.viewBox.baseVal.width / svg.getBoundingClientRect().width;
  drag = { id: event.pointerId, svg, unit, x0: event.clientX, y0: event.clientY, ax: adj.x, ay: adj.y };
  svg.setPointerCapture(event.pointerId);
  event.preventDefault();
});
app.addEventListener("pointermove", (event) => {
  if (!drag || event.pointerId !== drag.id) return;
  const adj = getPhotoAdjust(state, state.domain);
  adj.x = Math.round(drag.ax + (event.clientX - drag.x0) * drag.unit);
  adj.y = Math.round(drag.ay + (event.clientY - drag.y0) * drag.unit);
  refreshPhotoTransform(drag.svg.closest(".xf-atlas"), state);
});
for (const type of ["pointerup", "pointercancel"]) {
  app.addEventListener(type, (event) => { if (drag?.id === event.pointerId) drag = null; });
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && state.lightbox) {
    state.lightbox = null;
    render();
  }
});
render();
