<p align="center">
  <img src="assets/banner.png" alt="SomeOS banner" width="100%" />
</p>

<h1 align="center">SomeOS</h1>

<p align="center">
  A desktop operating system simulator that runs in the browser: a virtual file system with access control,
  a built-in browser, integrity checks with a blue screen and recovery mode, and a standalone Windows build.<br/>
  Built with React, TypeScript and Vite.
</p>

<p align="center">
  <a href="https://github.com/MinhbaoGDVN/SomeOS/releases"><img src="https://img.shields.io/github/v/release/MinhbaoGDVN/SomeOS?style=flat-square" alt="Release" /></a>
  <a href="https://github.com/MinhbaoGDVN/SomeOS/stargazers"><img src="https://img.shields.io/github/stars/MinhbaoGDVN/SomeOS?style=flat-square" alt="Stars" /></a>
  <img src="https://img.shields.io/badge/platform-Windows%20x64-0078D4?style=flat-square" alt="Platform" />
  <img src="https://img.shields.io/badge/stack-React%20%7C%20TypeScript%20%7C%20.NET%208-61DAFB?style=flat-square" alt="Tech stack" />
  <img src="https://img.shields.io/badge/license-MIT-green?style=flat-square" alt="License" />
</p>

<p align="center">
  <a href="https://github.com/MinhbaoGDVN/SomeOS/releases">Download SomeOS.exe</a>
  &nbsp;&middot;&nbsp;
  <a href="https://github.com/MinhbaoGDVN/SomeOS/issues">Report a Bug</a>
  &nbsp;&middot;&nbsp;
  <a href="#build-from-source">Build from Source</a>
</p>

---

## Screenshots

| Desktop | SomeWeb | BSOD |
|:--:|:--:|:--:|
| <img src="assets/desktop.png" alt="SomeOS desktop with File Explorer open" width="100%" /> | <img src="assets/someweb.png" alt="SomeWeb browser on the new tab page" width="100%" /> | <img src="assets/bsod.png" alt="SomeOS blue screen after an unhandled exception" width="100%" /> |

## What's Inside

| Area | Description |
|---|---|
| Virtual File System | A tree of files and folders stored in `localStorage`, shared by every app. Explorer, Notepad, VS Code, Paint and Word all read and write the same tree. |
| Access control | System folders are protected at the VFS layer. Standard users are denied on `C:\SomeOS\System32` and the like; elevation goes through an explicit UAC prompt. |
| SomeWeb | A tabbed browser with bookmarks, history and internal pages (`someos://home`, `someos://about`). It can open HTML files from the VFS. |
| Integrity and recovery | An error boundary catches render errors and unhandled exceptions and shows a blue screen. Deleting a core system file triggers a stop code and sends the system to a Recovery screen with a 10-second reinstall flow. |
| Desktop shell | Window manager with drag, resize, snap, minimize and maximize; Start menu with live tiles; taskbar; action center; lock screen and sign-in for three accounts (`user`, `Administrator`, `SYSTEM`). |
| Standalone build | A WinForms and WebView2 wrapper embeds `dist/` into a single self-contained `SomeOS.exe`. A local loopback server serves the embedded files. |

## Quick Start

### Option 1: Run the portable executable

1. Download `SomeOS.exe` from the [Releases](https://github.com/MinhbaoGDVN/SomeOS/releases) page.
2. Optionally verify the checksum against the SHA-256 hash listed on the release page. In PowerShell:

   ```powershell
   Get-FileHash .\SomeOS.exe -Algorithm SHA256
   ```

3. Run `SomeOS.exe`.

Notes:

- The executable is self-contained (about 100 to 150 MB). You do not need Node.js or .NET installed.
- It needs the Microsoft Edge WebView2 Runtime. Windows 11 includes it; on Windows 10 you may need to install it.
- Windows SmartScreen may warn about an unrecognized app because the build is not code-signed. Choose **More info**, then **Run anyway**, after checking the hash.

### Option 2: Run the web version

```bash
git clone https://github.com/MinhbaoGDVN/SomeOS.git
cd SomeOS
npm install
npm run dev
```

Open the URL printed in the terminal (usually `http://localhost:5173`). The default password for the `user` account is `1234`.

## Build from Source

### Prerequisites

- Node.js 18 or newer
- .NET 8 SDK (only for the standalone `.exe`)
- Windows 10 or 11 x64 (only for the standalone `.exe`)

### Web build

```bash
npm install
npm run build      # type check + production build into dist/
npm run preview    # serve dist/ locally
```

### Standalone executable

```bash
npm run build:exe
```

This runs `build_exe.bat`, which:

1. Builds the web app with `npm run build`.
2. Publishes `desktop/SomeOS.Desktop.csproj` as a single self-contained file.
3. Writes the result to `release\SomeOS.exe`.

You can also run `.\build_exe.bat` directly. The build embeds `dist/` into the executable, so run the web build first if you change the app.

## Roadmap

- [x] Core desktop shell, window manager and built-in apps
- [x] Virtual file system with ACL, integrity checks, blue screen and recovery
- [x] Standalone single-file Windows build (.NET 8, WebView2)
- [ ] SomeOS Mobile: touch-first UI and PWA support
- [ ] Android APK via Capacitor, built with GitHub Actions

## Tech Stack

- **Web app:** React 18, TypeScript (strict), Vite, Web Audio API, `qrcode`
- **Standalone build:** C# on .NET 8, WinForms, Microsoft Edge WebView2, embedded loopback HTTP server

## License

Released under the [MIT License](LICENSE). Copyright (c) 2026 MinhbaoGDVN (MBS INC).
