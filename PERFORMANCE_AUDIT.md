# Synthetic performance audit

2026-12-18. Milliseconds except row counts and bytes. Single samples, concurrent local load, not field data. No truncation.

Metric | 1,000 | 10,000 | 100,000
---|---:|---:|---:
CSV parse | 7 | 40 | 266
XLSX parse | 134 | 318 | 3473
Normalize both | 42 | 302 | 2715
DB init | 1728 | 1476 | 1382
Prepare and stage | 269 | 1008 | 9938
Match incl. init | 2106 | 2680 | 12193
Render 25 | 53.1 | 28.9 | 66.2
Search | 80.5 | 63.6 | 224.7
Filter/sort/page | 0.4 | 1 | 6.4
PDF | 273 | 351 | 2748
XLSX export | 740 | 2763 | 12567
Matched CSV | 75 | 380 | 3696
Audit CSV | 71 | 479 | 6027
Save | 197 | 2010 | 23538
Backup | 144 | 1142 | 14628
Verify | 189 | 1233 | 15314
Install | 89 | 955 | 11894
Match max timer gap | 49.5 | 151.4 | 226.6
Review gap | 69.6 | 165.7 | 1084.7
Export gap | 32.2 | 52 | 264.1
Max sampled page JS bytes | 39013535 | 165125138 | 643746212

Node 24.21.0 [import harness](tests/import-benchmark.mjs): headerless three-column CSV and ExcelJS XLSX, verifies every normalized coefficient, currency and direction. Excludes generation. Edge 159.0.4402.55 Vite development modules: run matching, review, export and archive benchmark Python files with RECON_URL=http://localhost:5186. Each uses independent synthetic data. Review includes a 25-row view, not 100k DOM rows. Export includes transfer; the audit log is synthetic. Timer gaps are blocking proxies, not INP. Worker heaps, WASM linear memory and isolated worker startup not measured. At 100k backup occupied 193,940,448 bytes. Warn users to leave ample memory and disk. Profile review/finalization long tasks before broad large-file rollout.

## Database delivery
Dynamic database import starts on matching. Only the local MVP worker and WASM ship. Before this change configured service workers precached all assets, including DuckDB. They now exclude database chunk, worker and WASM until first use. Offline first match requires a previous online run on that release. Browser caches can evict assets. No CDN. Worker termination and retry tested.

Raw 39,362,651 bytes; gzip level 9 package 8,730,849, Brotli quality 5 local estimate 7,010,707. Packaging compression is not HTTP compression. Local Chromium raw server: application/wasm, no Content-Encoding, immutable one year. Two fetches transferred 39,362,951 bytes each including overhead (121.5 and 80.4 ms); no warm cache hit demonstrated. Local Wrangler decoded the packed file with matching SHA-256. Measure edge Content-Encoding, cache age and transferred bytes with cold and warm browser profiles before release.

## Lab startup
[Lab](tests/lab.py) on loopback: Chromium dashboard LCP 180 ms, CLS 0.00851; mobile WebKit dashboard 566 ms and 0. No DuckDB resources on observed startup pages before the explicit probe. Targets LCP ≤2500 ms, CLS ≤0.1, INP ≤200 ms. Event samples are not INP. First usable interaction, full INP and field p75 remain unverified. No telemetry added. Require explicit privacy review before any field collection.

### Actual local Pages emulator HTTP responses
Wrangler 4.176.0 GET of the packaged WASM with Accept-Encoding: br, gzip returned Content-Encoding: br and 7,261,668 body bytes. With gzip alone it returned 8,779,312 bytes. Both decoded byte-for-byte to the original. These are HTTP response bodies without headers, not production edge measurements.

## Phase B local checkpoint — 2026-12-21

Same three-column synthetic harness and original sizes, CSV / XLSX / normalization milliseconds: 1k 6/102/29, 10k 34/283/181, 100k 157/2371/1355. Parser worker 968,914 bytes (+311). See [baseline](RELEASE_GATE_REGISTER.md). Single runs cannot establish a speedup.

Extended harness now verifies scale and an independent arithmetic-series USD cents total for each source. Concurrent browser run: 1k 7/136/58, 10k 63/616/249, 50k 84/1218/656, 100k 154/2440/1587. The 10k variance warrants controlled repeated measurements; no performance gate closed. Wide-file peak memory and constrained hardware remain outstanding.

## Structural preflight (Phase B)

Node 24.21.0, single Windows samples. CSV / XLSX / normalize both, milliseconds:

Rows | Three columns | Ten columns (--wide)
---|---|---
1,000 | 7 / 125 / 27 | 9 / 238 / 36
10,000 | 24 / 406 / 175 | 49 / 949 / 231
50,000 | 81 / 1677 / 712 | 138 / 4357 / 706
100,000 | 155 / 3215 / 1292 | 254 / 7975 / 1239

The extra SAX pass trades CPU for rejecting large ranges before materialization. At 100k narrow, 3215 ms versus 2371 ms before preflight and 3025 ms at baseline. Not a median or device memory measurement. Both fixtures independently checked each source against 500,005,100,000 USD cents at 100k.

### Follow-up after regional CSV changes

Repeated single local samples at 100k, CSV / XLSX / both normalizations (ms): narrow 153 / 2979 / 1263; wide 252 / 8004 / 1275. Both scripts passed independent financial controls at 1k, 10k, 50k and 100k. Not a statistically controlled speed comparison. Browser peak RSS and constrained-device ceilings still unverified.

## International staging checkpoint — 2026-12-21

Four-size timings, separate advanced fixture, RSS limitations and review gaps are recorded in the latest evidence. No new file limits. [Evidence and open gates](INTERNATIONAL_HANDOVER.md).
