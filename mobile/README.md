# CyberWrath Tasks — Mobile & Desktop App

Built with **Next.js 16 (Static Export)**, **React 19**, **Tailwind CSS 4**, **Electron 45**, and **Capacitor 8**, connected to the root Laravel 13 backend via **Laravel Sanctum** bearer token authentication.

Everything compiles from a single Next.js static export (`out/`) so **Web**, **Desktop (Electron)**, and **Mobile (Android + iOS via Capacitor)** share the exact same codebase.

Includes **Home Dashboard**, **My Tasks (List & Kanban Board)**, **Projects & Lists**, **Workspace Management (Status & CRUD)**, **Encrypted Credentials Vault**, **Notifications Inbox**, and configurable API Server URL settings.

---

## Requirements

- **Node.js 20+**
- **Laravel backend running** in the repo root (`php artisan serve` on `http://localhost:8000`)
- **Desktop (Electron):** No external toolchain needed (Electron ships in `devDependencies`)
- **Android:** Android Studio + Android SDK (JDK 17+)
- **iOS:** Xcode (macOS only)

---

## Quick Start

1. Configure the Laravel API URL in `mobile/.env.local` (copy from `.env.example`):
   ```env
   NEXT_PUBLIC_API_URL=http://localhost:8000
   ```
   > On physical Android/iOS devices, you can also tap the **Server** icon on the Sign In screen (or **Settings** tab) and set your LAN IP (e.g. `http://192.168.1.50:8000`) or production HTTPS URL.

2. Install dependencies:
   ```bash
   cd mobile
   npm install
   ```

---

## Web Development & Static Export

```bash
npm run dev              # Start Next.js dev server at http://localhost:3000
npm run lint             # Run ESLint
npx tsc --noEmit         # Run TypeScript typecheck
npm run build            # Build static export into mobile/out/
```

---

## Desktop (Electron)

```bash
npm run electron:dev          # Next.js dev server + Electron window with HMR
npm run electron:start        # Build static export (out/) + launch Electron
npm run electron:pack         # Unpacked desktop app in dist/ (for quick testing)
npm run electron:dist         # Build installers for all platforms
npm run electron:dist:win     # Windows installers (.exe NSIS + portable)
npm run electron:dist:mac     # macOS installers (.dmg + .zip)
npm run electron:dist:linux   # Linux installers (.AppImage + .deb)
```

### Electron App Icons
Place desktop icon files in `mobile/assets/` before running `electron:dist`:
```
mobile/assets/
├── icon.ico      # Windows (256x256)
├── icon.icns     # macOS (from 1024x1024 PNG)
└── icon.png      # Linux (512x512)
```

---

## Mobile (Capacitor — Android & iOS)

Native projects (`android/`, `ios/`) are generated on demand and are gitignored.

### Android
```bash
npm run mobile:add:android    # One-time: generate android/ project
npm run mobile:sync           # Build out/ and copy into android/ & ios/
npm run mobile:android        # Open android/ in Android Studio
npx cap run android           # Build & deploy to connected device/emulator
npx cap build android         # Build release APK/AAB (requires signing config)
```

### iOS (macOS only)
```bash
npm run mobile:add:ios        # One-time: generate ios/ project
npm run mobile:sync           # Build out/ and copy into android/ & ios/
npm run mobile:ios            # Open ios/ in Xcode
npx cap run ios               # Run on simulator/device
npx cap build ios             # Build release archive
```

---

## Mobile App Icons & Splash Screens (`mobile:assets`)

Icons and splash screens are generated with `@capacitor/assets`. Place source images in `mobile/assets/`:

```
mobile/assets/
├── icon-only.png          # 1024x1024 — square app icon
├── icon-foreground.png    # 1024x1024 — Android adaptive icon foreground
├── icon-background.png    # 1024x1024 — Android adaptive icon background
├── splash.png             # 2732x2732 — light splash screen
└── splash-dark.png        # 2732x2732 — dark splash screen
```

Then run (after `mobile:add:android` / `mobile:add:ios`):
```bash
npm run mobile:assets                     # Generate assets for all platforms
npx capacitor-assets generate --android   # Android only
npx capacitor-assets generate --ios       # iOS only
npx capacitor-assets generate --pwa       # PWA manifest & icons
```

---

## Scripts Reference

| Script | Description |
| --- | --- |
| `npm run dev` | Next.js dev server (`http://localhost:3000`) |
| `npm run build` | Static export into `out/` |
| `npm run lint` | ESLint check |
| `npm run electron:dev` | Next dev server + Electron window |
| `npm run electron:start` | Build `out/` and launch Electron |
| `npm run electron:pack` | Unpacked Electron build in `dist/` |
| `npm run electron:dist` | Packaged installers for all platforms |
| `npm run electron:dist:win` | Windows `.exe` installers |
| `npm run electron:dist:mac` | macOS `.dmg` and `.zip` |
| `npm run electron:dist:linux` | Linux `.AppImage` and `.deb` |
| `npm run mobile:add:android` | Generate Capacitor Android project |
| `npm run mobile:add:ios` | Generate Capacitor iOS project |
| `npm run mobile:sync` | Build `out/` and sync to Capacitor platforms |
| `npm run mobile:assets` | Generate Android/iOS icons and splash screens |
| `npm run mobile:android` | Open Android project in Android Studio |
| `npm run mobile:ios` | Open iOS project in Xcode |
