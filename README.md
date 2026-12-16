# CyberWrath Projects (TaskFlow) – Multi-User Project & Task Management System

A full-stack, multi-user, ClickUp-inspired project and task management platform built for **CyberWrath** (`https://cyberwrath.tech`) on **Laravel 13**, **Inertia.js v3**, **React 19**, **Tailwind CSS v4**, **Laravel Sanctum**, **Spatie Laravel Permission**, and **MySQL**, with a companion **Web / Desktop (Electron) / Mobile (Capacitor)** client in [`mobile/`](mobile/README.md).

## Features

- **Multi-Workspace Architecture**: Isolated workspaces with workspace switching, creation, settings, ownership transfer, and SMTP email invitations.
- **Database-Driven RBAC**: Default workspace roles (`Owner`, `Admin`, `Manager`, `Member`, `Viewer`), custom role creation with 25 granular permissions, and project-level access + permission overrides.
- **ClickUp-Style Workspace UI**: Expandable `Projects -> Lists` sidebar tree, grouped List View (inline editing, quick-complete, inline task creation, expandable subtasks, floating bulk-action bar), drag-and-drop Kanban Board View (`@dnd-kit`), and split-pane Task Detail Modal.
- **Projects & Independent Lists**: Project templates, progress tracking, archiving, and independent task lists per project.
- **Task Collaboration**: Subtasks, multiple assignees, priority flags, custom workspace statuses, tags, file attachments, `@mention` comments, and activity history.
- **Personal Dashboard & Calendar**: Real-time statistics, Team Workload overview, status chart, upcoming deadlines, and FullCalendar (Month/Week/Day) with drag-and-drop deadline rescheduling.
- **Notifications & Email Verification**: In-app notification bell + Inbox page, plus SMTP email verification (`MustVerifyEmail`) and invitation emails.
- **Mobile & Desktop Companion (`mobile/`)**: Next.js 16 static export + Electron 45 + Capacitor 8 (Android/iOS) connected via Laravel Sanctum Bearer tokens.

---

## Backend + Web Installation (Repo Root)

1. **Clone & install dependencies**
   ```bash
   composer install
   npm install
   ```

2. **Configure environment**
   Copy `.env.example` to `.env` and configure MySQL and SMTP:
   ```env
   APP_URL=http://localhost:8000

   DB_CONNECTION=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_DATABASE=tasklist
   DB_USERNAME=root
   DB_PASSWORD=

   MAIL_MAILER=smtp
   MAIL_SCHEME=smtps
   MAIL_HOST=mail.cyberwrath.tech
   MAIL_PORT=465
   MAIL_VERIFY_PEER=false
   MAIL_USERNAME="tasklist@cyberwrath.tech"
   MAIL_PASSWORD="your-smtp-password"
   MAIL_FROM_ADDRESS="tasklist@cyberwrath.tech"
   MAIL_FROM_NAME="${APP_NAME}"
   ```

3. **Generate key, migrate, and seed**
   ```bash
   php artisan key:generate
   php artisan migrate --seed
   ```

4. **Build frontend & run**
   ```bash
   npm run build
   composer run dev
   ```
   Or run `php artisan serve` (serves at `http://localhost:8000`).

### Default Seeded Account

- **Owner**: `jed@cyberwrath.tech` (username: `jed`, password: `password`)

### Running Backend Tests

```bash
php artisan test --compact
```

---

## Mobile & Desktop Companion (`mobile/`)

The `mobile/` folder contains the **Next.js 16 (Static Export) + Electron 45 + Capacitor 8** application connected to the Laravel `/api/*` endpoints via **Laravel Sanctum** bearer tokens (`config/cors.php` enabled).

Ensure the Laravel server is running at `http://localhost:8000`, then inside `mobile/`:

```bash
cd mobile
npm install
```

### Web & Static Build
```bash
npm run dev              # Web preview at http://localhost:3000
npm run lint             # ESLint check
npx tsc --noEmit         # TypeScript check
npm run build            # Compile static export into mobile/out/
```

### Desktop (Electron)
```bash
npm run electron:dev          # Next dev server + Electron window with HMR
npm run electron:start        # Build mobile/out/ + launch Electron window
npm run electron:pack         # Unpacked Electron build in mobile/dist/
npm run electron:dist         # Build installers for all platforms
npm run electron:dist:win     # Windows installers (.exe NSIS + portable)
npm run electron:dist:mac     # macOS installers (.dmg + .zip)
npm run electron:dist:linux   # Linux installers (.AppImage + .deb)
```

### Mobile (Capacitor — Android & iOS)
```bash
npm run mobile:add:android    # One-time: generate mobile/android/
npm run mobile:add:ios        # One-time: generate mobile/ios/ (macOS only)
npm run mobile:sync           # Build mobile/out/ and sync into android/ & ios/
npm run mobile:assets         # Generate app icons & splash screens from mobile/assets/
npm run mobile:android        # Open Android project in Android Studio
npm run mobile:ios            # Open iOS project in Xcode
npx cap run android           # Build & run on connected Android device/emulator
npx cap run ios               # Build & run on iOS simulator/device
```

### Generating Icons & Splash Screens
Place source images in `mobile/assets/` (`icon-only.png`, `icon-foreground.png`, `icon-background.png` at `1024x1024`, and `splash.png`, `splash-dark.png` at `2732x2732` for Capacitor; `icon.ico`, `icon.icns`, `icon.png` for Electron), then run:

```bash
cd mobile
npm run mobile:assets                     # Generate all mobile icons & splashes
npx capacitor-assets generate --android   # Android only
npx capacitor-assets generate --ios       # iOS only
npx capacitor-assets generate --pwa       # PWA icons & manifest
```

See [`mobile/README.md`](mobile/README.md) for full details and LAN/device server configuration.
