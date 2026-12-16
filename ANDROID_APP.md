# KurdAI Android app

KurdAI is a dedicated native Android application built with Jetpack Compose. It is not a WebView wrapper.

## Implemented in the current development branch

- Native KurdAI-branded home screen and navigation.
- Sorani Kurdish (RTL) and English (LTR) app interface with saved language preference.
- Sign-in using the existing KurdAI account API and shared session token.
- Account summary using the existing `/api/me` endpoint.
- Native KurdAI Chat using `/api/chat`.
- On-device chat history: up to 30 saved conversations can be reopened; history can be cleared from the device. This history is local and is not synchronized with the website.
- Native image-generation screen using the existing authenticated `/api/image` endpoint, quota status and saving generated images to the device gallery.
- An admin-only video workspace/status interface. It is not a public customer video studio.

## Not yet ready for public release

- Native registration and email verification UX.
- Full customer video studio: model and duration selection, reference uploads, server quote, explicit approval, job tracking/recovery and MP4 download.
- A verified, customer-safe video provider and billing configuration. Existing backend access gates intentionally block public generation until provider/API behavior, speech quality, durable storage, pricing, purchased-credit accounting and release controls have all been verified.
- Chat-history synchronization with the website; no shared history API is currently integrated.
- Signed Android App Bundle (AAB), Play Console listing, policy declarations and release testing on physical devices.

## Video generation release gate

The Android app must use the existing server-side authorization and quote/credit workflow. Do not bypass owner/admin or public-access checks in the client. Do not enable provider generation, public video access, live Stripe checkout, spending limits or runtime secrets as part of an Android UI change. Public video release requires explicit operational approval and verified configuration for provider credentials, native generation, billing, durable storage, currency conversion, media processing, tax, credit pricing and spending limits. A UI that merely displays capabilities is not evidence that customer generation is enabled.

## Build and distribution

The GitHub Actions workflow `.github/workflows/android.yml` currently builds a **debug APK** and uploads it as `kurdai-android-debug`. This artifact is for internal testing only; it is not a signed Play Store release.

A public Play Store release requires a securely managed Android upload/release signing key, a signed Android App Bundle (AAB), a configured Play Console app listing, required privacy/data-safety declarations, testing tracks and Google's review. Never commit signing keys or passwords to the repository.

## Safety

The app uses the existing KurdAI HTTPS API. No new provider, paid plan, subscription, checkout, provider credential or backend deployment is enabled by this Android work. Existing server-side no-spend and access controls remain authoritative. The app must not claim video or image features are available when the backend capability endpoint reports that they are disabled.
