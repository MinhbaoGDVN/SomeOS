import { useEffect, useRef, useState } from 'react';
import { useVfs } from '../vfs/VfsProvider';
import { buildBackup, parseBackup, readIntegrity, reinstall, type BackupFile } from '../system/integrity';
import { Logo } from './Logo';

/** Thời lượng thanh tiến trình cài đặt (ms). */
const INSTALL_MS = 10000;
/** Chờ thêm sau khi đạt 100% trước khi xóa dữ liệu và khởi động lại. */
const FINISH_DELAY_MS = 500;

/** Các bước cài đặt hiển thị theo mốc phần trăm. */
const STEPS: { upTo: number; label: string }[] = [
  { upTo: 15, label: 'Đang sao lưu cấu hình & kiểm tra gói khôi phục...' },
  { upTo: 35, label: 'Đang định dạng phân vùng hệ thống (C:\\)...' },
  { upTo: 65, label: 'Đang giải nén tệp hệ thống (C:\\SomeOS\\System32)...' },
  { upTo: 85, label: 'Đang thiết lập quyền ACL & bảo mật tài khoản...' },
  { upTo: 95, label: 'Đang khôi phục dữ liệu người dùng (nếu có chọn file sao lưu)...' },
  { upTo: 100, label: 'Hoàn tất cài đặt, đang khởi động lại...' },
];

const stepFor = (pct: number) => STEPS.find((s) => pct < s.upTo) ?? STEPS[STEPS.length - 1];

/** Màn hình khôi phục: hệ thống đã hỏng do mất tệp cốt lõi, cần cài lại SomeOS. */
export function Recovery() {
  const { tree } = useVfs();
  const reason = readIntegrity()?.reason ?? 'Tệp hệ thống bị thiếu hoặc hỏng';
  const [restore, setRestore] = useState<BackupFile | null>(null);
  const [fileName, setFileName] = useState('');
  const [err, setErr] = useState('');
  const [installing, setInstalling] = useState(false);
  const [pct, setPct] = useState(0);
  const finished = useRef(false);

  // Tiến trình cài đặt: chạy theo thời gian thực trong INSTALL_MS, không phụ thuộc tốc độ máy.
  useEffect(() => {
    if (!installing) return;
    let raf = 0;
    let done: number | undefined;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(100, ((now - start) / INSTALL_MS) * 100);
      setPct(p);
      if (p < 100) {
        raf = requestAnimationFrame(tick);
      } else if (!finished.current) {
        finished.current = true;
        // Hoàn tất: chờ thêm một nhịp rồi mới xóa dữ liệu và khởi động lại.
        done = window.setTimeout(() => reinstall(restore), FINISH_DELAY_MS);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      if (done !== undefined) window.clearTimeout(done);
    };
  }, [installing, restore]);

  const exportBackup = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(buildBackup(tree), null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'someos-backup.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const onFile = async (file: File) => {
    try {
      const b = parseBackup(await file.text());
      if (!b) {
        setErr('Tệp sao lưu không hợp lệ.');
        return;
      }
      setRestore(b);
      setFileName(file.name);
      setErr('');
    } catch {
      setErr('Không đọc được tệp.');
    }
  };

  const startInstall = () => {
    if (!window.confirm('Cài lại SomeOS sẽ xóa toàn bộ dữ liệu hiện có. Tiếp tục?')) return;
    finished.current = false;
    setPct(0);
    setInstalling(true);
  };

  if (installing) {
    const step = stepFor(pct);
    const shown = Math.floor(pct);
    return (
      <div className="rec">
        <div className="rec-card rec-install">
          <div className="rec-logo">
            <Logo size={72} />
          </div>
          <h2>Đang cài lại SomeOS...</h2>
          <div className="rec-step">{step.label}</div>
          <div className="rec-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={shown}>
            <div className="rec-fill" style={{ width: `${pct}%` }} />
          </div>
          <div className="rec-pct">{shown}%</div>
          <p className="rec-note">Vui lòng không đóng tab trình duyệt.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="rec">
      <div className="rec-card">
        <Logo size={48} />
        <h2>SomeOS không thể khởi động</h2>
        <p className="rec-reason">Lý do: {reason}</p>
        <p>
          Tệp hệ thống trong System32 đã bị thiếu hoặc hỏng. Để tiếp tục, hãy cài lại SomeOS. Bạn có thể xuất sao lưu
          dữ liệu người dùng trước khi cài lại.
        </p>

        <div className="rec-row">
          <button className="btn" onClick={exportBackup}>
            Xuất sao lưu dữ liệu người dùng
          </button>
        </div>

        <div className="rec-row">
          <label className="btn">
            Chọn tệp sao lưu
            <input
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onFile(f);
              }}
            />
          </label>
          {fileName && <span className="rec-file">{fileName}</span>}
        </div>
        {err && <div className="login-err">{err}</div>}

        <div className="rec-row">
          <button className="btn danger" onClick={startInstall}>
            {restore ? 'Cài lại và khôi phục dữ liệu' : 'Cài lại SomeOS (xóa mọi dữ liệu)'}
          </button>
        </div>
      </div>
    </div>
  );
}
