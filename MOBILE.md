# ApexMDS — Native iOS, Android & Mac (Capacitor 9 + Electron)

The web app in this repo is wrapped with [Capacitor 9](https://capacitorjs.com/)
into real native apps. One codebase, same 18 screens, same Supabase sync and
IndexedDB storage — no rewrite.

- **App ID:** `com.apextmds.app`
- **App name:** ApexMDS
- **Version:** 1.0 (versionCode 1)

## What changed for mobile

- `capacitor.config.ts` — app id/name, `webDir: dist`, dark status bar/splash.
- `vite.config.ts` — `base: './'` so built assets load from the Capacitor
  local origin as well as the web.
- `src/main.tsx` — service worker is skipped in the native app (Capacitor
  does not support the PWA service worker); native init runs on startup.
- `src/utils/native.ts` — status bar colour/style, keyboard resize, splash hide.
- `src/utils/haptics.ts` — Capacitor Haptics in the app, `navigator.vibrate`
  fallback on web.
- `android/` and `ios/` — generated native projects, committed to the repo.
- `.github/workflows/ci.yml` — Node 20 → 22 (the PDF test needs
  `Promise.withResolvers`, Node 22+). This also fixes the failing CI on main.
- `.github/workflows/android-release.yml` — builds a debug APK on every push
  to `capacitor-mobile` and attaches it to a GitHub Release on `v*` tags.
- `electron/` + `.github/workflows/mac-release.yml` — macOS desktop app
  (Electron 45, same `dist/`), built on a macOS runner, `.dmg` + `.zip`
  attached to the same GitHub Release on `v*` tags. Unsigned: first launch
  needs right-click -> Open in Finder.
- Note on binary files: the `android/` and `ios/` folders are committed
  text-only in this branch — launcher/splash PNGs and `gradle-wrapper.jar`
  are binary and are regenerated in CI (`npx cap add android` in the
  Android workflow) and locally by `npx cap add android/ios` + `cap sync`.

## Build locally

```bash
npm ci
npm run mobile:sync        # build web + copy into android/ and ios/
npm run mobile:open:android  # needs Android Studio
npm run mobile:open:ios      # needs Xcode on a Mac
npm run mac:dev              # run the Mac desktop app locally
npm run mac:dist             # build .dmg + .zip (needs a Mac for signing;
                             # unsigned build works from the GitHub workflow)
```

## Install the Android APK (no Play Store needed)

1. Push a tag: `git tag v1.0.0-mobile && git push origin v1.0.0-mobile`
   (or download the APK from the latest `android-release` workflow run).
2. On your Android phone, open the Release, download `app-debug.apk`,
   tap it and allow "Install unknown apps" for your browser if asked.
3. Open ApexMDS, go to Settings → Cross-Device Real Cloud Sync, enter your
   Supabase URL + anon key and sign in — the same account as on Mac.

## Mac (desktop app)

Download `ApexMDS-1.0.0.dmg` (or `.zip`) from the GitHub Release, drag
ApexMDS to Applications, then right-click -> Open the first time (unsigned
build, no notarization). It is the same app as the web version, in a
1400x920 desktop window, with offline storage and Supabase sync in Settings.

## iOS

Open `ios/App/App.xcworkspace` in Xcode on a Mac, pick your team/signing,
then Run on a device or Product → Archive for TestFlight/App Store.
An IPA cannot be built on Linux or on GitHub's Ubuntu runners without Apple
signing certificates — that step needs a Mac + an Apple Developer account
($99/year for App Store distribution; free signing works for your own device).

## Notes / limits

- Supabase sync, image atlas (Wikimedia/Radiopaedia) and the update proxy
  still need internet; everything else works offline.
- The update proxy (`/api/update-proxy`) is not bundled in the app — the
  Update Centre shows its honest "proxy not set up" state until it is deployed.
- Debug APKs are not Play Store releases. For Play Store, build a signed
  release AAB (`./gradlew bundleRelease`) with a keystore and upload it in
  Play Console ($25 one-time).
