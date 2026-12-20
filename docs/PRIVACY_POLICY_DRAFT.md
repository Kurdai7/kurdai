# KurdAI Privacy Policy — publication draft

**Status: DRAFT — NOT READY TO PUBLISH**

This draft is based on the current repository implementation reviewed on 2026-12-18. It must be completed and approved by the service owner before it is copied to a public URL or submitted to Google Play. It is not legal advice.

## 1. Service operator and contact

KurdAI is operated by: **[LEGAL OPERATOR NAME — REQUIRED]**

Country / business address: **[REQUIRED]**

Privacy contact email: **[REQUIRED — use an address controlled by the operator]**

Do not publish this policy until these details are completed.

## 2. Information the service processes

Depending on the features a person uses, KurdAI currently processes:

- Account information: email address, password verifier (the password itself is not stored in the account table), account verification state and account creation time.
- Authentication information: a session token is held by the client; the server stores a cryptographic hash of the token and its expiry.
- Chat information: messages submitted to the chat service and, for signed-in app users who enable/use chat history sync, conversation titles, message text and update times stored against that user's account.
- Image-generation information: the text prompt submitted to the image endpoint and the generated image returned to the user. Confirm whether prompts or generated images are retained by any provider before publication.
- Billing information: checkout/order identifiers, selected product/amount, payment status and credit ledger entries where billing is enabled. Payment-card details should be handled by the payment processor, not stored by KurdAI; verify the live Stripe configuration and data flow before publication.
- Technical/security information: IP-derived rate-limit identifiers and request/security logs used to protect the service. Confirm exact log fields and retention periods with the hosting configuration.

## 3. How information is used

Information is used to create and secure accounts, verify email addresses, authenticate sessions, provide chat and image features, synchronize a user's chat history, manage credits and orders where enabled, prevent abuse, maintain the service and respond to support requests.

KurdAI should not use account passwords as chat prompts or expose one user's account data to another user.

## 4. Service providers and sharing

The current codebase integrates or is configured to use these service providers for hosting, storage, email, AI and payment functions:

- Cloudflare Workers, D1 and Workers AI for application hosting, account/database functions and chat.
- Resend for account-verification email.
- Google AI services for video-generation workflows in the separate processor, subject to feature gates and operator configuration.
- Stripe for payment processing where checkout is enabled.
- Render for the separately hosted video-processing service.
- Cloudflare R2 for configured video/job storage workflows.

**Owner verification required:** confirm which providers are active in production, what exact data each receives, the applicable account regions/transfer arrangements, and whether any other analytics, crash reporting, CDN or monitoring providers are enabled. Do not list a provider as active solely because code supports it.

KurdAI does not sell personal information. Do not make a stronger advertising or tracking claim until all website and app SDKs have been audited.

## 5. Chat and generated content

Chat messages are sent to the configured AI service to produce a response. Signed-in chat history sync is stored in KurdAI's D1 database and associated with the signed-in account. The app's clear-history action requests deletion of the account's synchronized conversation history and clears the device copy. Verify the deployed backend and actual deletion behavior before representing this as a fully available production feature.

Prompts and reference files used for image/video generation may be transmitted to the selected AI provider when that generation feature is enabled. Public customer video generation is currently gated in the reviewed codebase. Do not enable it or describe it as generally available until provider data handling and retention are verified.

## 6. Retention and deletion

Account, session, verification, chat, billing, security-log and generated-media retention periods must be confirmed by the operator and documented here before publication.

Users must be given a working way to request account closure and deletion of personal information. **[OWNER MUST PROVIDE AND TEST THE ACCOUNT-DELETION / PRIVACY-REQUEST PROCESS.]**

Some records may need to be retained where required for security, accounting, dispute resolution or legal obligations. The exact scope and retention periods require operator/legal review.

## 7. Security

The reviewed implementation uses HTTPS API endpoints, password hashing, hashed session tokens, expiring sessions, account-scoped chat history and server-side authorization checks. No online service can guarantee absolute security. The operator should maintain access controls, secret management, backups and incident-response procedures.

## 8. Children's privacy

KurdAI is not intended for children under the minimum age required by applicable law. The operator must determine the target age group and complete Google Play's target-audience and Families declarations accurately. Do not publish until this section has been reviewed against the actual product and applicable law.

## 9. International processing

KurdAI and its service providers may process information in countries other than the user's country. The operator must identify relevant provider regions, transfer safeguards and any required disclosures before publication.

## 10. Changes

This policy may be updated as the service changes. The public policy must show its effective date and a way for users to review material changes.

**Effective date: [SET ON APPROVAL]**

---

## Owner sign-off checklist — complete before publication

- [ ] Legal operator name and country/address supplied.
- [ ] Privacy contact email supplied and tested.
- [ ] Production inventory of Cloudflare, Resend, Google, Stripe, Render, R2 and any analytics/crash tools confirmed.
- [ ] Exact data sent to each provider and provider retention/region terms checked.
- [ ] Account deletion and privacy-request workflow implemented and tested.
- [ ] Retention periods and backup deletion rules decided.
- [ ] Google Play target audience, Data safety and content-rating answers completed from the actual release build.
- [ ] Policy reviewed for applicable privacy and consumer laws.
- [ ] Effective date approved and public HTTPS URL verified.
