# KurdAI Android app

KurdAI is being built as a dedicated Android application with its own native Jetpack Compose interface. It is not a WebView wrapper and does not open the website as its user interface.

## Native features in this iteration

- KurdAI branded native Android navigation and home screen.
- Native account sign-in using the existing KurdAI login API and shared session token.
- Native account summary using the existing /api/me endpoint.
- Native KurdAI Chat screen using the existing /api/chat endpoint.
- Native image-generation screen using the existing authenticated /api/image endpoint.
- Existing backend, accounts and data remain shared with kurdai.net.

## Still to implement and verify

- Native account registration and email verification flow.
- Complete native video studio: model selection, prompt, reference uploads, quotes, explicit approval, job polling, resume and downloads.
- Native chat history persistence and richer conversation controls.
- Image quota display and saving generated images to device gallery.
- Physical-device testing, accessibility and release polish.

## Build

The workflow .github/workflows/android.yml builds a debug APK and stores it as a GitHub Actions artifact named kurdai-android-debug. The artifact is for testing only; it is not a Play Store signed release.

For a public release, create and securely store an Android upload/release signing key, configure signing secrets in GitHub, and build a signed Android App Bundle (AAB). Never commit signing keys or passwords.

## Safety

The app talks only to the existing KurdAI HTTPS API. No new AI provider, paid plan, subscription, checkout, provider credential, or backend deployment is introduced by this Android work. Existing server-side no-spend controls remain authoritative. The app must not claim video or image features are available when the backend capability endpoint says they are disabled.
