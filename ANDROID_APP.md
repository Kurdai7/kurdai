# KurdAI Android app

KurdAI is a dedicated native Android application built with Jetpack Compose. It is not a WebView wrapper.

## Implemented in the current development branch

- Native KurdAI-branded home screen and navigation.
- Sorani Kurdish (RTL) and English (LTR) app interface with saved language preference.
- Sign-in using the existing KurdAI account API and shared session token.
- Account summary using the existing `/api/me` endpoint.
- Native KurdAI Chat using `/api/chat`.
- Shared chat history: up to 30 conversations sync to the signed-in KurdAI account through `/api/chat-history`, so the same account can restore them on another device. Older local-only conversations upload after sign-in; clearing history requests deletion from the account and device.
- Native image-generation screen using the existing authenticated `/api/image` endpoint, quota status and saving generated images to the device gallery.
- An admin-only video workspace/status interface. It is not a public customer video studio.

## Privacy policy draft

A source-based owner-review draft is available at [docs/PRIVACY_POLICY_DRAFT.md](docs/PRIVACY_POLICY_DRAFT.md). It is intentionally marked **not ready to publish**: the legal operator identity, privacy contact, provider inventory/regions, retention periods and tested account-deletion process must be confirmed by the owner before a public policy URL is created or submitted to Google Play.

## Not yet ready for public release

- Registration is implemented in the app through the existing `/api/register` endpoint; the verification-email and return-to-app experience still needs a physical-device test, including opening the verification link and signing in afterward.
- Full customer video studio: model and duration selection, reference uploads, server quote, explicit approval, job tracking/recovery and MP4 download.
- A verified, customer-safe video provider and billing configuration. Existing backend access gates intentionally block public generation until provider/API behavior, speech quality, durable storage, pricing, purchased-credit accounting and release controls have all been verified.
- Verify shared chat-history sync and deletion on physical devices against the deployed backend, including confirming that one account cannot read or delete another account's conversations.
- Signed Android App Bundle (AAB), Play Console listing, a public privacy policy URL, Data safety/content-rating declarations, testing tracks and release testing on physical devices.

## Video generation release gate

The Android app must use the existing server-side authorization and quote/credit workflow. Do not bypass owner/admin or public-access checks in the client. Do not enable provider generation, public video access, live Stripe checkout, spending limits or runtime secrets as part of an Android UI change. Public video release requires explicit operational approval and verified configuration for provider credentials, native generation, billing, durable storage, currency conversion, media processing, tax, credit pricing and spending limits. A UI that merely displays capabilities is not evidence that customer generation is enabled.

## Build and distribution

The GitHub Actions workflow `.github/workflows/android.yml` currently builds a **debug APK** and uploads it as `kurdai-android-debug`. This artifact is for internal testing only; it is not a signed Play Store release.

A public Play Store release requires a securely managed Android upload/release signing key, a signed Android App Bundle (AAB), a configured Play Console app listing, required privacy/data-safety declarations, testing tracks and Google's review. Never commit signing keys or passwords to the repository.

## Safety

The app uses the existing KurdAI HTTPS API. No new provider, paid plan, subscription, checkout, provider credential or backend deployment is enabled by this Android work. Existing server-side no-spend and access controls remain authoritative. The app must not claim video or image features are available when the backend capability endpoint reports that they are disabled.
