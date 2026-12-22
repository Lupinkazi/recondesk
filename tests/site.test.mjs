import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  cpSync,
  rmSync,
  existsSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";

for (const origin of ["", "https://product.example"]) {
  test("isolated product distribution " + (origin || "preview"), (t) => {
    const cwd = mkdtempSync(join(tmpdir(), "recondesk-site-"));
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    for (const file of [
      "public",
      ...readdirSync(".").filter((f) => f.endsWith(".md")),
    ])
      cpSync(file, join(cwd, file), { recursive: true });
    execFileSync(
      process.execPath,
      [resolve("scripts/site.mjs"), "--standalone"],
      { cwd, env: { ...process.env, PUBLIC_SITE_ORIGIN: origin } },
    );
    const root = join(cwd, "dist-site");
    const read = (path) => readFileSync(join(root, path), "utf8");
    const files = readdirSync(root, { recursive: true });
    assert.deepEqual(
      files.filter((f) => /\.(js|wasm)$/.test(f)),
      ["product.js"],
    );
    assert.equal(files.filter((f) => f.endsWith(".html")).length, 18);
    for (const file of files.filter((f) => f.endsWith(".html"))) {
      const html = read(file);
      assert.equal(html.includes("noindex"), !origin || file === "404.html");
      assert.doesNotMatch(html, /\?page=|VITE_|<input|<form/);
      for (const [, path] of html.matchAll(/(?:href|src)="(\/[^"]*)"/g))
        assert.ok(
          existsSync(join(root, path, path.endsWith("/") ? "index.html" : "")),
          path,
        );
      if (origin && file !== "404.html") {
        const canonical = html.match(/rel="canonical" href="([^"]+)"/)[1];
        assert.ok(
          canonical.startsWith(origin + "/") &&
            read("sitemap.xml").includes("<loc>" + canonical + "</loc>"),
        );
        assert.ok(html.includes('property="og:image"'));
      }
    }
    assert.equal(read("robots.txt").includes("Disallow: /"), !origin);
    assert.match(read("guide/pricing/index.html"), /Personal · \$39/);
    assert.match(read("guide/pricing/index.html"), /Professional · \$99/);
    assert.match(read("guide/ledger.csv"), /PO-221,-68.00,USD/);
    assert.match(read("guide/bank.csv"), /PO-221,-86.00,USD/);
    const rebuild = () => execFileSync(process.execPath, [resolve("scripts/site.mjs"), "--standalone"], {
      cwd, env: { ...process.env, PUBLIC_SITE_ORIGIN: origin }, stdio: "pipe",
    });
    rebuild();
    writeFileSync(join(root, "workspace.js"), "unexpected");
    assert.throws(rebuild, /Unexpected site output/);
    assert.equal(read("workspace.js"), "unexpected");
  });
}
