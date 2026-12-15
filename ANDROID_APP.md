# KurdAI Android app

This is the dedicated Android application shell for KurdAI. It launches the existing KurdAI service at https://kurdai.net inside an Android app window, retaining the same account, backend, features and data as the website. It is not a second account system and does not introduce a new AI provider or paid service.

## Included

- Android app identity: KurdAI (net.kurdai.app)
- Secure HTTPS-only loading of the KurdAI website
- Kurdish RTL content is provided by the existing website
- Android back navigation
- Multi-file image/video selection for existing upload controls
- External links open outside the app
- Debug APK is built by the Android GitHub Actions workflow

## Build

The workflow .github/workflows/android.yml builds a debug APK and stores it as a GitHub Actions artifact named kurdai-android-debug. The artifact is for testing only; it is not a Play Store signed release.

For a public release, create and securely store an Android upload/release signing key, configure signing secrets in GitHub, and build a signed Android App Bundle (AAB). Never commit signing keys or passwords. Verify login, video/image uploads, downloads, payment-disabled state and Android back navigation on physical devices before release.

## Scope and limitations

This first Android version is a dedicated KurdAI-branded Android app shell that uses the same live KurdAI website and backend. It does not duplicate the web product as a separate native UI. Features continue to depend on the website and its network connection. Offline AI generation is not supported. No new provider charges, subscriptions, payment activation or backend deployment are part of this app scaffold.
