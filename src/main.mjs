import { xiangfaState, mountXiangfa, handleXiangfaClick, handleXiangfaChange } from "./ui.mjs";

const app = document.querySelector("#app");
const render = () => mountXiangfa(app, xiangfaState);
app.addEventListener("click", (event) => { if (handleXiangfaClick(event, xiangfaState)) render(); });
app.addEventListener("change", (event) => { if (handleXiangfaChange(event, xiangfaState)) render(); });
render();
