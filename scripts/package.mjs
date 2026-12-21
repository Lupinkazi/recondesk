import {
  readFileSync,
  writeFileSync,
  readdirSync,
  unlinkSync,
  statSync,
} from "node:fs";
import { gzipSync, gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
process.chdir(
  process.argv.includes("--local-copy") ? "node_modules/.tmp/pages" : "dist",
);
const files = () =>
  readdirSync(".", { recursive: true })
    .filter((f) => statSync(f).isFile())
    .map((f) => f.replaceAll("\\", "/"))
    .sort();
const wasm = files().filter((f) => f.endsWith(".wasm"));
assert.equal(wasm.length, 1);
const [path] = wasm;
const bytes = readFileSync(path);
assert(WebAssembly.validate(bytes));
for (const part of [
  "parser.worker-",
  "export.worker-",
  "kdf.worker-",
  "duckdb-browser-mvp.worker-",
  "product.html",
  "_headers",
  "report-licenses.txt",
  "THIRD_PARTY_NOTICES.md",
])
  assert(
    files().some((f) => f.includes(part)),
    part,
  );
for (const f of files().filter((f) => /\.(js|html)$/.test(f))) {
  const text = readFileSync(f, "utf8");
  assert(
    !/https?:\/\/(localhost|127\.0\.0\.1):\d+|sourceMappingURL=data:/.test(
      text,
    ),
    f,
  );
}
if (process.argv.includes("--pages")) {
  const packed = gzipSync(bytes, { level: 9 });
  assert(bytes.equals(gunzipSync(packed)));
  writeFileSync(path + ".bin", packed);
  writeFileSync(
    "_routes.json",
    JSON.stringify({ version: 1, include: ["/" + path], exclude: [] }),
  );
  writeFileSync(
    "_worker.js",
    readFileSync(new URL("./wasm-worker.mjs", import.meta.url), "utf8").replace(
      "__WASM__",
      "/" + path,
    ),
  );
  unlinkSync(path);
  for (const f of files()) assert(statSync(f).size <= 25 * 1024 ** 2, f);
}
writeFileSync(
  "SHA256SUMS",
  files()
    .filter((f) => f !== "SHA256SUMS")
    .map(
      (f) =>
        createHash("sha256").update(readFileSync(f)).digest("hex") + "  " + f,
    )
    .join("\n") + "\n",
);
console.log(path, bytes.length, "verified");
