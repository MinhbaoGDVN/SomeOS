# SomeOS Desktop

Vỏ WinForms + WebView2 đóng gói bản `dist/` của SomeOS thành `release/SomeOS.exe`.

- Chạy từ thư mục gốc project: `npm run build:exe` (hoặc `build_exe.bat`).
- Yêu cầu build: .NET 8 SDK, Windows 10/11 x64.
- Máy người dùng: chỉ cần WebView2 Runtime (Windows 11 đã có sẵn). Không cần cài .NET vì bản build là self-contained.
- Dung lượng `release/SomeOS.exe` khoảng 100–150 MB do đã gói sẵn .NET 8 runtime.
- Cổng loopback cố định `47651` để localStorage không mất giữa các lần mở (đổi trong `LocalServer.cs`).
