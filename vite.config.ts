import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
const { version } = JSON.parse(readFileSync("package.json", "utf8"));
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

const built = new Date(
  Number(process.env.SOURCE_DATE_EPOCH ?? Date.now() / 1000) * 1000,
).toISOString();
let licensingOrigin = "";
export default defineConfig({
  worker: { format: "es" },
  // Discover worker-only dependencies before the first in-memory import.
  optimizeDeps: {
    include: [
      "jspdf",
      "fflate",
      "papaparse",
      "exceljs",
      "@duckdb/duckdb-wasm",
      "apache-arrow",
    ],
  },
  plugins: [
    react(),
    {
      name: "licensing-origin",
      configResolved(config) {
        const api = config.env.VITE_LICENSE_API;
        if (
          config.command === "build" &&
          config.mode === "production" &&
          (config.env.VITE_TEST_EDITION ||
            config.env.VITE_CHECKOUT ||
            (api && new URL(api).protocol !== "https:"))
        )
          throw Error(
            "Production requires HTTPS, no test edition and checkout disabled",
          );
        if (
          config.command === "build" &&
          process.env.RELEASE_CHANNEL === "commercial" &&
          (!api ||
            config.mode !== "production" ||
            ["localhost", "127.0.0.1", "[::1]"].includes(new URL(api).hostname))
        )
          throw Error(
            "Commercial builds require a configured production licensing service",
          );
        if (
          config.mode === "staging" &&
          (config.env.VITE_TEST_EDITION ||
            (config.env.VITE_CHECKOUT &&
              config.env.VITE_CHECKOUT !== "PADDLE_SANDBOX") ||
            (api && new URL(api).protocol !== "https:"))
        )
          throw Error("Staging requires HTTPS and sandbox-only checkout");
        licensingOrigin = api;
        const keys = JSON.parse(config.env.VITE_LICENSE_KEYS || "{}");
        for (const key of Object.values(keys))
          if (
            !key ||
            typeof key !== "object" ||
            "d" in key ||
            !("kty" in key) ||
            key.kty !== "EC" ||
            !("crv" in key) ||
            key.crv !== "P-256" ||
            !(
              "x" in key &&
              typeof key.x === "string" &&
              /^[A-Za-z0-9_-]{43}$/.test(key.x)
            ) ||
            !(
              "y" in key &&
              typeof key.y === "string" &&
              /^[A-Za-z0-9_-]{43}$/.test(key.y)
            )
          )
            throw Error("Public P-256 verification keys only");
        if (!api) return;
        const url = new URL(api);
        if (
          url.origin !== api ||
          (url.protocol !== "https:" && url.hostname !== "localhost")
        )
          throw Error("Use an HTTPS licensing origin without a trailing slash");
        if (!Object.keys(keys).length)
          throw Error("Set VITE_LICENSE_KEYS for the licensing API");
      },
      writeBundle(options) {
        const dir = options.dir!;
        const headers = readFileSync("public/_headers", "utf8");
        writeFileSync(
          resolve(dir, "_headers"),
          licensingOrigin
            ? headers.replace(
                "connect-src 'self'",
                "connect-src 'self' " + licensingOrigin,
              )
            : headers,
        );
        writeFileSync(
          resolve(dir, "release.json"),
          JSON.stringify({
            version,
            built,
            id: version + "@" + built,
            licenseMajor: 1,
          }),
        );
      },
      transformIndexHtml(html) {
        const api = licensingOrigin;
        return api
          ? html.replace(
              "default-src 'self';",
              "default-src 'self'; connect-src 'self' " +
                new URL(api).origin +
                ";",
            )
          : html;
      },
    },
    tailwindcss(),
    {
      name: "offline-shell",
      apply: "build",
      generateBundle(_, bundle) {
        const urls = [
          "/index.html",
          "/recondesk.svg",
          "/comparison.svg",
          "/manifest.webmanifest", "/icon-192.png", "/icon-512.png",
          ...Object.keys(bundle)
            .filter((k) => k.startsWith("assets/"))
            .map((k) => "/" + k),
        ];
        this.emitFile({
          type: "asset",
          fileName: "offline.js",
          source: `
const files=${JSON.stringify(urls)}
const version='rd-shell-${version}-${built}'
const matching=files.filter(path=>path.endsWith('.wasm')||path.includes('duckdb-')||path.includes('/database-'))
self.addEventListener('install',event=>event.waitUntil(caches.open(version).then(cache=>cache.addAll(files.filter(path=>!matching.includes(path))))))
self.addEventListener('message', event=>{
  const port=event.ports[0]
  if(event.data!=='matching-assets-v1'||!port)return
  event.waitUntil((async()=>{
    try{
      const keys=await (await caches.open(version)).keys()
      const urls=new Set(keys.map(request=>request.url))
      const complete=matching.some(p=>p.endsWith('.wasm'))&&matching.some(p=>p.includes('.worker-'))&&matching.some(p=>p.includes('/database-'))
      port.postMessage(!complete?'unknown':matching.every(p=>urls.has(new URL(p,self.location.origin).href))?'present':'missing')
    }catch{port.postMessage('unknown')}
  })())
})
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('rd-shell-')&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url)
 if(event.request.method!=='GET'||url.origin!==self.location.origin)return
 const path=url.pathname==='/'?'/index.html':url.pathname
 if(files.includes(path))event.respondWith(caches.open(version).then(cache=>cache.match(path)).then(async hit=>{
   if(hit)return hit
   const response=await fetch(event.request)
   if(response.status===200&&!response.redirected&&!response.headers.get('content-type')?.includes('text/html')&&(!path.endsWith('.wasm')||response.headers.get('content-type')?.startsWith('application/wasm'))){
     try{await (await caches.open(version)).put(path,response.clone())}catch{/* Storage pressure must not prevent matching. */}
   }
   return response
 }))
})
`,
        });
      },
    },
  ],
});
