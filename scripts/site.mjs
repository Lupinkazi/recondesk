import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  lstatSync,
  existsSync,
  readdirSync,
} from "node:fs";
import { resolve } from "node:path";

const home = readFileSync("public/product.html", "utf8");
const section = (start, end) => home.split(start)[1].split(end)[0];
const example = section("<!-- example -->", "<!-- /example -->");
const faq = section(
  "<h2>Frequently asked questions</h2>",
  '<div class="actions">',
);
const photo = "<figure>" + section("<figure>", "</figure>") + "</figure>";
const plans = section(
  "<h2>One-time pricing</h2>",
  '<a href="/guide/pricing/">',
);
const pages = {
  features: [
    "Features",
    "Trace each difference back to a source row.",
    "<h2>Check the import</h2><p>Preview CSV or Excel worksheets, choose headers and confirm column assignments. Review invalid dates and amounts before matching.</p><h2>Review the exceptions</h2><p>Inspect exact pairs, possible duplicates and outstanding items. Record decisions and export a report from the reviewed snapshot.</p>" +
      photo,
  ],
  workflow: [
    "How it works",
    "Follow a reconciliation from input to archive.",
    '<h2>1. Choose a period</h2><p>Export the same account and period from your bank and ledger. Keep both originals.</p><h2>2. Confirm the mapping</h2><p>Check date order, currency, signs and decimal separators. Compare the preview with your source.</p><h2>3. Review and close</h2><p>Inspect proposed matches, resolve exceptions and compare independent balances. Finalize only after review. Save a revision and download an encrypted backup.</p><a href="/guide/docs/">Read the detailed guide</a>',
  ],
  solutions: [
    "Solutions",
    "Choose a workflow for your records.",
    "<h2>Bookkeepers and firms</h2><p>Keep client files separate. Professional templates reuse confirmed layouts; check new headers each month.</p><h2>Retail and e-commerce</h2><p>Check deposits against the ledger. Investigate combined payouts, timing and fees separately instead of forcing a pair.</p><h2>Cooperatives, NGOs and finance teams</h2><p>Preserve a finalized revision and share a report through your approved channel. Reviewer labels are not verified signatures.</p>",
  ],
  pricing: [
    "Pricing",
    "Compare Personal and Professional editions.",
    plans +
      '<h2>What both editions include</h2><p>CSV and Excel import, matching, review, reporting, local encryption and portable backups. No automatic renewal. Update expiry does not cancel eligible v1 use.</p><p>Prices exclude applicable taxes. No orders or card details are accepted here.</p><a href="/guide/licence/">Read the draft licence agreement</a>',
  ],
  demo: [
    "Try a reconciliation",
    "Compare USD amounts for three already aligned references. This example uses no uploads or stored records.",
    example +
      '<h2>What to check next</h2><p>Compare PO-221 with the receipt before changing either source. Equal amounts alone do not prove a match. In the workspace, confirm currency, direction and dates, then review exceptions.</p><a href="/guide/docs/">Download the sample files</a>',
  ],
  security: [
    "Security and privacy",
    "Your statements, reconciliation decisions and reports are processed locally.",
    '<h2>What leaves the device?</h2><p>The host sees ordinary asset requests and connection information. Configured licensing uses purchase identifiers, email, device proofs and activation metadata. Payments would use a separate provider. Keep financial details out of device names.</p><h2>What does the vault protect?</h2><p>Argon2id and AES-GCM protect saved records. Some metadata may remain visible. Locking the vault does not hide an active reconciliation, downloaded reports or original files.</p><h2>Before clearing browser data</h2><p>Save your revision, download an encrypted backup in Backup Center and test restoration in a separate empty profile. Verify revision history and totals. Keep your passphrase separately. Clearing site data can remove your vault and device key.</p><a href="/guide/privacy/">Read the draft privacy policy</a>',
  ],
  docs: [
    "Getting started",
    "Use a current desktop browser and trusted synthetic files for the preview.",
    '<h2>Practice with two files</h2><p><a download href="/guide/bank.csv">Download sample bank CSV</a> · <a download href="/guide/ledger.csv">Download sample ledger CSV</a></p><p>Choose New Reconciliation. Import one file per slot. Choose the first row as headers. Map Date, Reference, Amount and Currency. Use AD, YYYY-MM-DD, decimal point and positive inflow. Confirm both previews.</p><h2>Review and reporting</h2><p>Run matching. Check both equal amounts, then investigate the USD 18 difference on PO-221. Never alter a source to force completion. Review outstanding records, verify independent totals and export PDF, Excel or CSV. Finalized revisions are read only; reopen with a reason.</p><h2>Import troubleshooting</h2><p>Use UTF-8 CSV, UTF-16 CSV with a byte-order mark, or a visible, unprotected XLSX sheet. Select the separator before import. A reusable profile proposes settings, not verified column positions. Check the currency, date order and sign against your source. Keep identifiers and precise decimals as text. Split files over 20 MiB CSV, 10 MiB XLSX, 100,000 rows or 200 columns. For complex workbooks export a simpler CSV. Check regional grouping and debit signs. Unverified BS conversion is unavailable.</p><h2>Save and restore</h2><p>Create a vault with a unique passphrase, save a revision and download a backup. In an empty profile inspect the backup, verify its contents, install it and open a historical revision. Locking the vault hides saved history, not the active session. Save before closing the tab or refreshing; temporary work is lost.</p><h2>Activation and devices</h2><p>In a configured build, inspect your licence token under Licensing &amp; Activation. Use a non-financial device label, activate, then check Devices. Deactivate unused browsers before changing profiles. Licence recovery cannot unlock a vault.</p><h2>Offline use</h2><p>Run matching online first on each configured version. Test offline reload and export. If files were evicted, reconnect and load the build again. Browser storage is not a backup.</p>',
  ],
  faq: [
    "Frequently asked questions",
    "Practical answers about local reconciliation.",
    faq +
      "<details><summary>Do I have to upload my files?</summary>No. The workspace reads local files. The public demo uses built-in examples only.</details><details><summary>Can I buy now?</summary>No. Checkout is closed pending commercial review.</details>",
  ],
  releases: [
    "Release notes",
    "Version 1.0.0-rc.1 is an internal preview.",
    "<h2>Import safeguards</h2><p>Checked ZIP expansion, checksums and workbook structure limits now precede Excel loading. Use trusted files only. Physical device testing and release approval remain outstanding.</p>",
  ],
  about: [
    "About ReconDesk",
    "ReconDesk helps accounting professionals reconcile financial records while retaining control of their data.",
    "<h2>Our approach</h2><p>Keep the source rows visible, require explicit regional settings and preserve review history. The financial workspace runs in your browser rather than uploading your statements for processing.</p>",
  ],
  support: [
    "Contact and support",
    "For internal preview support, contact the person who supplied your build. A verified public support address is pending.",
    '<h2>Report a problem safely</h2><p>Include your browser version, the step that failed and instructions using the sample files. Never send statements, exported reports, encrypted backups, licence tokens or passphrases.</p><p>Suspect an incorrect result? Stop editing, preserve the originals and verify a separate backup before retrying.</p><a href="/guide/docs/">Troubleshoot an import</a>',
  ],
};
const drafts = {
  privacy: "PRIVACY_POLICY",
  terms: "TERMS_OF_SERVICE",
  licence: "EULA",
  refunds: "REFUND_POLICY",
  updates: "LICENCE_UPDATE_POLICY",
};
const escape = (text) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
for (const [slug, file] of Object.entries(drafts)) {
  const [heading, ...body] = readFileSync(file + ".md", "utf8")
    .trim()
    .split(/\r?\n\s*\r?\n/);
  const html = body
    .map(
      (p) =>
        "<p>" +
        escape(p)
          .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
          .replace(/\[([^\]]+)\]\((\w+)\.md\)/g, (_, label, key) => {
            const dest =
              Object.keys(drafts).find((k) => drafts[k] === key) || "support";
            return '<a href="/guide/' + dest + '/">' + label + "</a>";
          }) +
        "</p>",
    )
    .join("");
  pages[slug] = [
    heading.replace(/^# /, ""),
    "Draft for review only. Not published terms or an offer to sell.",
    html,
  ];
}
const isolated = process.argv.includes("--standalone");
const origin = isolated ? process.env.PUBLIC_SITE_ORIGIN : "";
if (
  origin &&
  (new URL(origin).origin !== origin || !origin.startsWith("https://"))
)
  throw Error("Use a bare HTTPS site origin");
const root = resolve(isolated ? "dist-site" : "public");
const outputs = new Map();
function write(path, data) {
  outputs.set(resolve(root, path), data);
}
function render(slug, title, description, body) {
  const path = slug ? "/guide/" + slug + "/" : "/";
  let html = home;
  if (slug)
    html = html
      .replace(
        /<main id="main">[\s\S]*?<\/main>/,
        () =>
          '<main id="main" class="wrap article"><h1>' +
          escape(title) +
          "</h1><p>" +
          escape(description) +
          "</p>" +
          body +
          "</main>",
      )
      .replace(
        /<title>.*?<\/title>/,
        "<title>" + escape(title) + " | ReconDesk</title>",
      )
      .replace(
        /<meta name="description".*?>/,
        '<meta name="description" content="' + escape(description) + '">',
      );
  if (isolated) html = html.replaceAll("/product.html", "/");
  if (origin && slug !== "404")
    html = html.replace(
      '<meta name="robots" content="noindex,nofollow">',
      '<link rel="canonical" href="' +
        origin +
        path +
        '"><meta property="og:url" content="' +
        origin +
        path +
        '"><meta property="og:type" content="website"><meta property="og:title" content="' +
        escape(title) +
        '"><meta property="og:description" content="' +
        escape(description) +
        '"><meta property="og:image" content="' +
        origin +
        '/review.png"><meta name="twitter:card" content="summary_large_image">',
    );
  return html;
}
for (const [slug, content] of Object.entries(pages))
  write("guide/" + slug + "/index.html", render(slug, ...content));
for (const side of ["bank", "ledger"])
  write(
    "guide/" + side + ".csv",
    "Date,Reference,Amount,Currency\r\n2026-01-02,INV-1042,1250.00,USD\r\n2026-01-03,PO-218,-324.50,USD\r\n2026-01-04,PO-221," +
      (side === "bank" ? "-86.00" : "-68.00") +
      ",USD\r\n",
  );
if (isolated) {
  for (const file of [
    "product.css",
    "product.js",
    "recondesk.svg",
    "review.png",
    "inter-latin.woff2",
    "report-licenses.txt",
  ])
    write(file, readFileSync("public/" + file));
  write(
    "index.html",
    render(
      "",
      "ReconDesk | Local bank reconciliation",
      "Compare bank statements with your ledger on your device.",
    ),
  );
  write(
    "404.html",
    render(
      "404",
      "Page not found",
      "Check the address or return to the product overview.",
      '<a href="/">Return home</a>',
    ),
  );
  write(
    "_headers",
    "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  X-Frame-Options: DENY\n  Content-Security-Policy: default-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'\n" +
      (origin ? "" : "  X-Robots-Tag: noindex, nofollow\n"),
  );
  write(
    "robots.txt",
    "User-agent: *\n" +
      (origin
        ? "Allow: /\nSitemap: " + origin + "/sitemap.xml"
        : "Disallow: /") +
      "\n",
  );
  if (origin)
    write(
      "sitemap.xml",
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        ["/", ...Object.keys(pages).map((s) => "/guide/" + s + "/")]
          .map((p) => "<url><loc>" + origin + p + "</loc></url>")
          .join("") +
        "</urlset>",
    );
}

// Rebuild the same distribution without deleting unknown files or publishing stale routes.
if (isolated && existsSync(root)) {
  if (lstatSync(root).isSymbolicLink()) throw Error("Unexpected site output link");
  for (const path of readdirSync(root, { recursive: true })) {
    const target = resolve(root, path);
    const entry = lstatSync(target);
    if (!entry.isDirectory() && (!entry.isFile() || !outputs.has(target)))
      throw Error("Unexpected site output. Use a clean distribution directory.");
  }
}
for (const [target, data] of outputs) {
  mkdirSync(resolve(target, ".."), { recursive: true });
  writeFileSync(target, data);
}
