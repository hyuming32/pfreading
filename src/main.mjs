import { xiangfaState, mountXiangfa, handleXiangfaClick, handleXiangfaChange, handleXiangfaInput } from "./ui.mjs";

const app = document.querySelector("#app");
const render = () => mountXiangfa(app, xiangfaState);
app.addEventListener("click", (event) => { if (handleXiangfaClick(event, xiangfaState)) render(); });
app.addEventListener("change", (event) => { if (handleXiangfaChange(event, xiangfaState)) render(); });
app.addEventListener("input", (event) => { if (handleXiangfaInput(event, xiangfaState)) render(); });
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && xiangfaState.lightbox) {
    xiangfaState.lightbox = null;
    render();
  }
});
render();
