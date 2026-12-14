// 打包 src/main.mjs 並內嵌進 page.html，產生單檔離線版 index.html
import { build } from "esbuild";
import { readFile, writeFile } from "node:fs/promises";

const result = await build({
  entryPoints: [new URL("./src/main.mjs", import.meta.url).pathname],
  bundle: true, format: "iife", minify: true, write: false, logLevel: "warning",
});
const bundle = result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const template = await readFile(new URL("./page.html", import.meta.url), "utf8");
await writeFile(new URL("./index.html", import.meta.url), template.replace("/*APP_BUNDLE*/", () => bundle));
console.log("已產生 index.html");
