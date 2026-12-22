# Commercial decision: NO-GO
| Check | Result |
|---|---|
| Personal $39 USD, Professional $99 USD, one user, one-time | PASS local policy and mocked catalog; real price/product IDs BLOCKED |
| Unexpected product, recurring price, currency, subtotal, duplicate event | PASS synthetic validation |
| Issuance, cap, device proof, recovery, offline, ended update period | PASS local signed fixture |
| Refund, partial refund, chargeback, reversal | PASS simulated events only |
| Merchant approval and Nepal payout eligibility | BLOCKED: provider confirmation absent |
| Real sandbox purchase, tax/receipt, webhook and delivery | BLOCKED: seller catalog, sandbox secrets, public endpoints and verified sender missing |
| Production Worker, D1, signing keys and webhook secrets | BLOCKED: no approved environment or binding IDs |
| Public support and legal review | BLOCKED: no approved contact or professional clearance |

Live checkout remains disabled. The provider boundary accepts Paddle Sandbox only. No payment or customer email sent. Do not substitute development licences for receipts. Confirm both real one-time price IDs and product IDs, complete a purchase per edition, reconcile signed events against provider totals, repeat delivery, test refunds, recovery and actual inbox delivery. Record redacted evidence before seeking approval.

Edge fixture runs with RECON_RESTRICTION=revoked and suspended separately via node tests/licensing-browser.mjs. After activation the fixture emits a full refund or chargeback. The UI checks signed status, then exercises client access, financial processing, exports, archive save, lock/unlock and encrypted backup. Clean restore opens historical revisions without a purchased grant. These runs block the service worker to permit deliberate export-worker failure injection. Normal offline tests run separately. No new paid rights are needed for existing local data. A clean restore is not device transfer.

See [licensing runbook](server/licensing/README.md), [policy](LICENCE_UPDATE_POLICY.md) and [provider design](BLOCK12.md).

## Block 14 external evidence register

No live checkout, purchase, message or provider call was made by this verification. [Local fixture tests](docs/block14/final-unit.txt) exercise catalog verification, repeat events, refunds, chargebacks, failed delivery, retry and recovery. This is not provider evidence.

| Requirement | State | Evidence required to close |
|---|---|---|
| Paddle seller approval | BLOCKED | Written approval for seller and product |
| Nepal merchant eligibility | BLOCKED | Provider confirmation for the legal entity and jurisdiction |
| Payout verification | BLOCKED | Verified payout account, currency and provider status |
| Products and prices | BLOCKED | Sandbox product and one-time USD price IDs, 39 and 99, no renewal |
| Sandbox purchases | BLOCKED | One captured transaction per edition; reconcile tax, subtotal, balance, receipt, signed event and grant |
| Refund | BLOCKED | Real sandbox adjustment, partial then full on suitable separate purchases; verify retained then revoked rights |
| Chargeback | BLOCKED | Provider-supported sandbox dispute and reversal, signed status and existing data access |
| Duplicate webhook | BLOCKED | Redeliver the same signed event; exactly one grant and no duplicate fulfilment |
| Purchase confirmation and licence delivery | BLOCKED | Verify separate Paddle receipt and Resend licence in a controlled inbox, not just HTTP acceptance |
| Failed delivery and retry | BLOCKED | Controlled recipient failure, pending state, repair, wait for lease expiry, authenticated retry and one delivered grant |
| Recovery | BLOCKED | Verify delivery to original address, single-use code, expiry, fresh session and resend |
| Professional legal review and support | BLOCKED | Counsel sign-off and verified contact, policy dates and escalation ownership |

Missing real sandbox catalog, callback origin, secrets, verified sender and test inbox. Use the [Worker runbook](server/licensing/README.md) for configuration. Record timestamps, redacted event references, counts, response status and observed mailbox outcome only. Never capture signed grants, codes, raw bodies, keys, financial files or production credentials. If the provider cannot simulate a required event, keep that row BLOCKED.

## Phase H — local sandbox safeguards, not merchant verification

[Paddle country guidance](https://www.paddle.com/help/start/intro-to-paddle/which-countries-are-supported-by-paddle) describes supplier exclusions, not approval for a specific Nepal entity, bank, currency or payout. Obtain written confirmation for the seller, supported customers and settlement route. Compare the existing raw-body verifier with [Paddle signature guidance](https://developer.paddle.com/webhooks/about/signature-verification/) during the signed callback exercise. Do not rely on a redirect.

The sandbox adapter rejects credential-bearing or non-HTTPS checkout destinations, shared workspace origins, preset queries/fragments, path changes and duplicate or mismatched transaction identifiers. Validate the exact path with the sandbox catalog before enabling sandbox checkout. Real provider identifiers, verified sender, controlled inbox, test orders, duplicate callbacks, refunds, chargebacks and reversal evidence remain unavailable. No customer or live credentials used. Preserve original one-time prices and existing data access.

## International staging checkpoint — 2026-12-21

See [merchant checklist](MERCHANT_ONBOARDING.md). Nepal absence from the exclusion list is not payout or seller approval. No change to existing licence terms. [Evidence and open gates](INTERNATIONAL_HANDOVER.md).
