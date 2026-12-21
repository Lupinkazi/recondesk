# Privacy evidence
**No financial payload observed in tested flows.** This is a bounded observation, not proof for every browser, deployment or provider.

[Network record](docs/network.csv): Edge mixed workflow, from dashboard and synthetic CSV/XLSX through matching, exports, encrypted backup and restoration into another context. Set RECON_TRACE=docs/network.csv and RECON_JOURNEY=1 for python tests/archive_browser.py. Paths omit queries and collapse browser-local schemes. Browser assertions use actual URLs, methods and bodies. Import also watches outgoing WebSocket frames. Review checks query-free requests after initial navigation. Browser PDF viewer assets and blob downloads are local, not analytics.

| Class | Observed or expected data |
|---|---|
| Static | Same-origin GET for document, JS, CSS, SVG, local fonts, worker code and WASM. Host can see IP and asset requests. |
| Licensing | Separate fixture checks device proof and public key, installation, nonce, token, action, label and time; recovery uses email/reference or challenge ID/code; management uses session and optional device. No private JWK in device request. |
| Payments | Worker adapter uses Paddle Sandbox for catalog/transaction verification. Separate checkout handles payment. Mocked only. |
| Email | Worker sends licence or recovery messages through Resend when configured. Fixture captures locally. No real delivery tested. |
| Other | No external fonts, analytics, remote crash reports or financial API detected. No production provider trace available. |

Configured service worker caches listed same-origin GET assets only, not API POSTs or financial files. Licensing browser tests inspect shell cache and offline reload. Unconfigured preview does not register that worker. IndexedDB storage tests look for synthetic private name, description, reference, template, archive, amount and passphrase in stored records and backup, then verify authenticated recovery. Licence identity and nonextractable device signing key are separate from vault AES keys. Metadata, timestamps and lengths can be visible. Exports, original files, browser history, unlocked UI, OS backups and extensions remain outside vault protection.

Before release inspect real sandbox traffic and provider/host logs, including redirects, support and retention. Do not collect raw customer traces or deploy analytics without separate approval.

## Block 14 — 2026-12-18

[Chromium synthetic journey](docs/block14/extended.txt) and [redacted network trace](docs/block14/network.csv): 48 GETs, all zero-body, no unexpected destination or WebSocket in the monitored workflow. The licensing browser suite separately validates allowed fields and absence of private device key material. [Revoked](docs/block14/revoked.txt) and [suspended](docs/block14/suspended.txt) signed local cases retained existing data access. No provider, production or edge inference. Real staging traffic and provider retention remain BLOCKED.
