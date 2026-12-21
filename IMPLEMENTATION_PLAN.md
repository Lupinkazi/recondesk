# Implementation plan

Each phase ends with a reviewed diff, focused commit, evidence and updated gates. Repeat clean install, forced type build, lint, Node financial tests, production build, relevant browser/axe journeys and Pages validation. Stop promotion on unexplained differences. Use synthetic inputs only.

| Phase | Depends on | Acceptance |
|---|---|---|
| A baseline | RC | Record commit, audit, benchmark, browser restore and packaging in the register. |
| B hardening | A | Check actual ZIP output before ExcelJS, then workbook object limits, malformed inputs, cancellation, quota recovery, dependency reachability and SBOM. Benchmark narrow and wide 1k/10k/50k/100k samples. Investigate repeat median regressions over 10% on comparable hardware. |
| C discovery | A; publication gated | Build separate crawlable product, documentation and policy surfaces. Verify synthetic-only demo isolation, local previews, keyboard, reflow, metadata and no private indexing. Confirm domain and legal text before canonical publication. |
| D workspace | A, shared UI from C | Preserve URLs and history; test unsaved-work warnings, locked states, authorized revision filters and read-only reporting. |
| E international | B, D | Confirm regional presets, delimiter/encoding and import profiles. Require reviewed translations and verified BS reference round trips. |
| F matching | B, E | Golden fixtures for each versioned flag; show provenance, differences and approval. Independently reconcile currency and direction controls including residuals. |
| G staging | B–F, assigned resources | Isolate Pages/Worker/D1, prove migrations, headers, offline cache eviction, overlapping tabs, old grants, restore and rollback on supported devices. |
| H commerce | G, merchant approval | Verify provider signatures, idempotency, purchase, refund, dispute reversal, mail retry, activation limits and recovery in sandbox only. |
| I decision | G, H, counsel | Review evidence, artifact hashes, notices, support and owner sign-off. No automatic deployment or merge. |

Rollback local changes by reverting focused commits newest first on a review branch. Rebuild from the original lock and rerun the same gates. Never clear browser storage. For hosted rollback use [the runbook](ROLLBACK_RUNBOOK.md).
B: local structure checks, dependency remediation and regression evidence recorded. Continue C independently of hardware gates.
C: local website and isolated demo validated. Publication remains gated. D reuses existing encrypted revision metadata.
D — workspace checkpoint: see release register for validated scope and outstanding work.
E — regional starting points: see release register for validated scope and outstanding work.
F — advisory settlement checkpoint: see release register for validated scope and outstanding work.
G — local preparation; remote BLOCKED: see release register for validated scope and outstanding work.
H — commercial preparation; external verification BLOCKED: see release register for validated scope and outstanding work.
D follow-up — session indicators: see release register for validated scope and outstanding work.
C follow-up — repeatable isolated output: see release register for validated scope and outstanding work.
I: local audit recorded. Continue independent product work; publication and commerce remain blocked.
Check opening and closing balances by source and currency: local checkpoint recorded in release register.
Add private browser diagnostics and matching cache checks: local checkpoint recorded in release register.
Support explicit CSV delimiters and BOM-marked UTF-16: local checkpoint recorded in release register.
Add workspace color schemes and table density controls: local checkpoint recorded in release register.

## International staging checkpoint — 2026-12-21

Local D–F increment verified. Next design review: allocation ownership, fees, reversals, residual carry and immutable reporting. Investigate ExcelJS streaming flake and review responsiveness before hosted rehearsal. [Evidence and open gates](INTERNATIONAL_HANDOVER.md).
