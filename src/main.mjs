import { xiangfaState, mountXiangfa, handleXiangfaClick, handleXiangfaChange, handleXiangfaInput, setUserPhoto } from "./ui.mjs";
import { openCamera, runMeasure } from "./capture.mjs";

const app = document.querySelector("#app");
const render = () => mountXiangfa(app, xiangfaState);
app.addEventListener("click", (event) => {
  const camera = event.target.closest("[data-xf-camera]");
  if (camera) {
    openCamera(xiangfaState.domain, {
      opener: camera,
      onPhoto: (domain, url) => {
        setUserPhoto(xiangfaState, domain, url);
        render();
      },
    });
    return;
  }
  const measure = event.target.closest("[data-xf-measure]");
  if (measure) {
    if (measure.getAttribute("aria-disabled") !== "true") runMeasure(xiangfaState, xiangfaState.domain, render);
    return;
  }
  if (handleXiangfaClick(event, xiangfaState)) render();
});
app.addEventListener("change", (event) => { if (handleXiangfaChange(event, xiangfaState)) render(); });
app.addEventListener("input", (event) => { if (handleXiangfaInput(event, xiangfaState)) render(); });
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && xiangfaState.lightbox) {
    xiangfaState.lightbox = null;
    render();
  }
});
render();
