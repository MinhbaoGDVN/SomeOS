<p align="center">
  <img src="assets/banner.png" alt="SomeOS banner" width="100%" />
</p>

# SomeOS (MVP)

Mô phỏng giao diện và trải nghiệm SomeOS trong trình duyệt, viết bằng React + TypeScript + Vite. Không dùng thư viện UI và không tải tài nguyên CDN bên ngoài.

## Yêu cầu

- Node.js 18 trở lên

## Chạy dự án

```bash
npm install
npm run dev
```

Mở địa chỉ hiển thị trong terminal (thường là http://localhost:5173).

Đóng gói bản production:

```bash
npm run build
npm run preview
```

## Tính năng

- **Window Manager**: kéo thả cửa sổ bằng thanh tiêu đề, kéo lên trên cùng để phóng to, kéo sát mép trái/phải để snap nửa màn hình, double-click thanh tiêu đề để phóng to/khôi phục, thu nhỏ xuống taskbar, click để đưa lên trên cùng.
- **VFS**: cây thư mục lưu trong state React và đồng bộ localStorage (khóa `fakeos.vfs.v1`). Nút **Reset Save** trong Start Menu hoặc menu chuột phải trên desktop đưa dữ liệu về trạng thái ban đầu.
- **Desktop & Taskbar**: double-click icon để mở app, chuột phải mở menu riêng, Start Menu có live tile, Action Center có độ sáng, taskbar có tìm kiếm và đồng hồ.
- **Ứng dụng**:
  - File Explorer: thanh địa chỉ, điều hướng thư mục, mở `.txt` bằng Notepad, hỏi mật khẩu khi tệp bị khóa.
  - Notepad: sửa và lưu trực tiếp vào VFS (Ctrl+S).
  - PowerShell: `help`, `ls`/`dir`, `cd`, `cat`/`type`, `clear`, `whoami`, `unlock <tệp> <mật khẩu>`.
  - Recycle Bin: xem, khôi phục hoặc xóa vĩnh viễn các tệp đã xóa.
- **Boot / Lock / Login**: màn hình khởi động ngắn, khóa máy và đăng nhập. Click hoặc nhấn phím để bỏ qua.

## Cấu trúc thư mục

```
src/
  vfs/          Cây VFS, dữ liệu khởi tạo, hàm tiện ích, provider + localStorage
  wm/           Window Manager: state, reducer, khung cửa sổ, layout snap/max, khai báo app
  apps/         Các ứng dụng tích hợp (Explorer, Notepad, Terminal, Recycle Bin)
  shell/        ShellContext: mở app/tệp, hỏi mật khẩu, reset
  components/   Desktop, Taskbar, Start, Action Center, context menu, icon SVG, boot flow
```

## Thêm mini-game hoặc app mới

1. Thêm `AppId` trong `src/wm/types.ts`.
2. Khai báo metadata (tiêu đề, kích thước, icon) trong `src/wm/appMeta.ts`.
3. Viết component trong `src/apps/` và thêm một case trong `renderApp` (`src/apps/index.tsx`).
4. Nếu app cần dữ liệu, đọc/ghi qua `useVfs()` hoặc tạo state riêng và lưu vào VFS bằng action `update`/`create`.

## Hạn chế của MVP

- Chưa hỗ trợ đổi kích thước cửa sổ bằng cách kéo viền.
- Mật khẩu lưu dạng văn bản thuần trong dữ liệu, chỉ phù hợp cho trò chơi mô phỏng.
- Các nút Wi-Fi, Bluetooth và Chế độ máy bay chỉ đổi trạng thái hiển thị.
