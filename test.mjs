// 以 esbuild 打包 src/verify.mjs（含 JSON）後執行
import { build } from "esbuild";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { stat } from "node:fs/promises";
import assert from "node:assert/strict";

const outfile = join(tmpdir(), `pfreading-verify-${process.pid}.mjs`);
await build({ entryPoints: [new URL("./src/verify.mjs", import.meta.url).pathname], bundle: true,
  platform: "node", format: "esm", outfile, logLevel: "warning" });
await import(pathToFileURL(outfile).href);
await import("./build.mjs");
const { size } = await stat(new URL("./index.html", import.meta.url));
assert.ok(size <= 175_000, `index.html 大小 ${size} bytes，超過 175 000 bytes`);
