import { build } from "vite";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
const read = (path) => readFileSync(path, "utf8");
const lock = JSON.parse(read("package-lock.json")).packages;
const ids = new Set();
function inventory() {
  return {
    name: "inventory",
    generateBundle(_, bundle) {
      for (const item of Object.values(bundle))
        if (item.type === "chunk")
          for (const id of Object.keys(item.modules))
            ids.add(id.replaceAll("\\", "/"));
    },
  };
}
await build({
  logLevel: "error",
  plugins: [inventory()],
  worker: { plugins: () => [inventory()] },
  build: { outDir: "node_modules/.tmp/inventory" },
});
let report =
  "# Production inventory\n\nOne row per installation. Bundle = observed Vite module or font asset; indirect code inside prebuilt libraries is opaque. No means no independent module observed. Maintenance reflects npm deprecation flags only, not an assurance of support. Findings use npm audit 2026-12-18; inherited flags are not separate advisories.\n\nPackage | Version | Purpose | Relationship | Licence | Upstream | Maintenance | Finding | Bundle\n---|---|---|---|---|---|---|---|---\n";
let notices =
  "# Third-party notices\n\nIncludes conservative production dependency superset. See also [report and font notices](report-licenses.txt).\n";
const seen = new Set();
for (const [path, entry] of Object.entries(lock)) {
  if (!path || entry.dev) continue;
  const pkg = JSON.parse(read(path + "/package.json"));
  const { name, version } = pkg;
  const bundle =
    [...ids].some(
      (id) =>
        id.includes("/" + path + "/") &&
        !id
          .split("/" + path + "/")
          .at(-1)
          .includes("node_modules/"),
    ) || name.startsWith("@fontsource");
  const finding =
    {
      glob: "c6wh-w8c3-cv3g",
    }[name] ||
    (["exceljs", "zip-stream", "archiver", "archiver-utils"].includes(
      name,
    )
      ? "Inherited"
      : "—");
  report +=
    [
      name,
      version,
      pkg.description || "Support library",
      lock[""].dependencies[name] ? "Direct" : "Transitive",
      entry.license || (name === "json-bignum" ? "MIT (file)" : "Unknown"),
      pkg.repository?.url || pkg.repository || pkg.homepage || "Not stated",
      entry.deprecated ? "Deprecated" : "Unflagged",
      finding,
      bundle ? "Yes" : "No",
    ]
      .map((x) => String(x).replace(/[|\n]/g, " "))
      .join(" | ") + "\n";
  const key = name + "@" + version;
  if (seen.has(key)) continue;
  seen.add(key);
  notices += "\n## " + key + "\n\n";
  const files = readdirSync(path, { withFileTypes: true })
    .filter(
      (f) =>
        f.isFile() &&
        /^(licen[cs]e|copying|notice|copyright)([.-]|$)/i.test(f.name),
    )
    .map((f) => path + "/" + f.name);
  if (name === "@duckdb/duckdb-wasm")
    files.push("docs/duckdb-wasm-LICENSE", "docs/duckdb-LICENSE");
  if (!files.length) {
    const md = readdirSync(path).find((f) => /^readme/i.test(f));
    const text = md && read(path + "/" + md);
    const match = text?.match(/(?:^|\n)#+\s*licen[cs]e\b[\s\S]*/i);
    notices += match
      ? match[0] + "\n"
      : "No standalone notice found; verify upstream before redistribution.\n";
  }
  for (const file of files) notices += "~~~~text\n" + read(file) + "\n~~~~\n";
}
writeFileSync("DEPENDENCY_INVENTORY.md", report);
writeFileSync("public/THIRD_PARTY_NOTICES.md", notices);
