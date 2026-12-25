# SomeOS Desktop

WinForms and WebView2 wrapper that packages the SomeOS `dist/` build into `release/SomeOS.exe`.

- Run from the project root: `npm run build:exe` (or `build_exe.bat`).
- Build requirements: .NET 8 SDK, Windows 10/11 x64.
- End-user requirements: only the WebView2 Runtime (already included in Windows 11). .NET is not needed because the build is self-contained.
- The `release/SomeOS.exe` file is about 100–150 MB because it bundles the .NET 8 runtime.
- The fixed loopback port `47651` keeps localStorage across launches (change it in `LocalServer.cs`).
