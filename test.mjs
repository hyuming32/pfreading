// 以 esbuild 打包 src/verify.mjs（含 JSON）後執行
import { build } from "esbuild";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const outfile = join(tmpdir(), `pfreading-verify-${process.pid}.mjs`);
await build({ entryPoints: [new URL("./src/verify.mjs", import.meta.url).pathname], bundle: true,
  platform: "node", format: "esm", outfile, logLevel: "warning" });
await import(pathToFileURL(outfile).href);
