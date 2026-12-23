# KurdAI website launch readiness (Sorani)

Updated: 2026-12-23

This checklist is for the website only. Android/iOS app work is out of scope.

## Current verified implementation state

- The Cloudflare Worker serves the static website and API routes.
- Account registration/login depends on D1 and verified email delivery (Resend configuration).
- The existing Stripe checkout implementation is present, but checkout is disabled by deployment configuration and requires approved live configuration and catalogue.
- FIB is preparation-only. `fib.js` deliberately returns 503 and never creates a payment or grants credits.
- The website contains a hidden, disabled FIB panel. No FIB merchant credentials or successful sandbox payment verification are present in the repository.
- FastPay KYB is not complete according to the merchant's supplied screenshot. Do not represent FastPay as available and do not attempt live integration until KYB and API access are approved.
- No S-Bank payment integration is present in the repository. A bank payout account is not itself a payment gateway.
- Public video generation is intentionally gated. Do not enable public generation or billable requests until provider credentials, cost controls, and end-to-end tests are verified.

## Intended customer payment flow

1. Customer signs in and chooses a server-defined credit pack.
2. Website creates a pending payment order tied to that customer and exact amount/currency.
3. Customer pays using an approved provider or manual bank-transfer instructions.
4. Provider status is verified server-side, or an administrator reviews a matching bank receipt and confirms the deposit.
5. Credits are granted exactly once through an immutable ledger transaction.
6. Customer can see order status and credit history.

Never grant credits because of a browser redirect, uploaded receipt alone, QR display, or unverified callback.

## Provider readiness

| Method | Current status | Required before launch |
|---|---|---|
| FIB (IQD) | Preparation only; disabled | FIB merchant approval, sandbox and production credentials, approved IQD packs, end-to-end verification |
| FastPay | KYB incomplete; not integrated | Complete KYB, obtain merchant/API access, confirm website payment product and settlement details, sandbox verification |
| S-Bank / bank transfer | No payment workflow verified in repository | Confirm exact receiving account details and currency, implement pending orders/receipt review/admin approval, test duplicate and mismatch handling |
| Stripe (EUR) | Code exists; checkout disabled | Approved live product/price IDs, restricted live key, webhook secret, account/legal eligibility, catalogue and release approvals, live end-to-end test |

Do not infer that an account used for payouts is an approved merchant checkout method.

## Required website work before public launch

- Implement a bank-transfer order workflow with server-side order creation, receipt upload to private storage, admin-only review, explicit approve/reject actions, and atomic one-time credit fulfillment.
- Keep account and payment records private; never store card data or provider secrets in the browser.
- Add D1 migrations and tests for order ownership, receipt validation, admin authorization, amount/currency matching, duplicate approvals, and ledger idempotency.
- Integrate FIB only after approved credentials are configured as Cloudflare Worker secrets.
- Integrate FastPay only after KYB approval and official merchant API documentation/credentials are received.
- Verify Resend email delivery, D1 schema, Cloudflare assets, and all required Worker bindings/secrets.
- Test chat, image, and video providers separately. Confirm actual provider responses, latency, failure handling, usage limits, and cost caps.
- Keep public video and billable API requests disabled until these tests pass and the owner explicitly approves activation.
- Run mobile and desktop browser checks, accessibility checks, and production smoke tests.

## Secrets and release safety

- Never commit API keys, bank account secrets, passwords, webhook secrets, or customer receipts.
- Add provider credentials only as encrypted Cloudflare Worker secrets.
- Keep payment and generation switches off in preview and production until each integration has passed its own verification.
- Deploying to production, enabling real charges, and enabling billable AI generation require explicit owner approval.

## Owner inputs still needed

- Confirm which bank transfer account(s) should be displayed for customer deposits and the exact currency for each.
- Provide official FIB merchant onboarding outcome and credentials through Cloudflare secrets, never in GitHub or chat.
- Complete FastPay KYB and obtain the official merchant API pack.
- Confirm final credit pack prices and quantities for IQD and EUR.
- Confirm the approved public launch scope for AI tools after provider tests.
