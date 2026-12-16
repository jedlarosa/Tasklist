# CyberWrath Tasks — Mobile & Desktop App

Built with **Next.js 16 (Static Export)**, **React 19**, **Tailwind CSS 4**, **Electron 45**, and **Capacitor 8**, connected to the root Laravel 13 backend via **Laravel Sanctum** bearer token authentication.

## Quick Start

1. Make sure the Laravel backend in the repo root is running (`php artisan serve` on `http://localhost:8000`).
2. Configure the API URL in `.env.local` (defaults to `http://localhost:8000` — or change it inside the app's Server settings screen for LAN/production):
   ```env
   NEXT_PUBLIC_API_URL=http://localhost:8000
   ```
3. Install dependencies and run:
   ```bash
   npm install
   npm run dev              # Web preview on http://localhost:3000
   npm run electron:dev     # Desktop Electron window + Next dev server
   npm run build            # Static export to out/
   npm run electron:start   # Run Electron against static export out/
   ```

## Capacitor Mobile Targets (Android / iOS)

```bash
npm run mobile:add:android   # One-time Android project setup
npm run mobile:sync          # Build out/ and sync to Capacitor platforms
npm run mobile:android       # Open in Android Studio
```

On physical Android/iOS devices, open the Server Settings icon on the sign-in screen (or Settings tab) and set your Laravel server URL to your LAN IP (e.g. `http://192.168.x.x:8000`) or HTTPS production domain.
