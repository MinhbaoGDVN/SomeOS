import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { isCorrupt } from '../system/integrity';

/** Thời gian thanh "thu thập thông tin lỗi" chạy đến 100% (ms). Không tự khởi động lại. */
const COLLECT_MS = 2500;
const TICK_MS = 50;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Vùng trống (quiet zone) theo chuẩn QR. */
const QUIET = 4;

/**
 * Màn hình lỗi xanh (BSOD). Không tự khởi động lại: chỉ reboot khi người dùng
 * bấm Khởi động lại hoặc nhấn Enter / R.
 */
export function Bsod({ code, detail, onReboot }: { code: string; detail?: string; onReboot: () => void }) {
  const [pct, setPct] = useState(0);
  const [showDetail, setShowDetail] = useState(false);
  const [startedAt] = useState(() => new Date().toISOString());
  const corrupt = isCorrupt();
  const module = detail ?? 'kernel.someos';
  const ref = useMemo(() => '0x' + hash(code + module).toString(16).toUpperCase().padStart(8, '0'), [code, module]);

  // Ma trận QR thật (sửa lỗi mức M) chứa thông tin lỗi để quét bằng điện thoại.
  const qr = useMemo(() => {
    const payload = `SomeOS BSOD | Stop: ${code} | Ref: ${ref} | Module: ${module}`;
    const { modules } = QRCode.create(payload, { errorCorrectionLevel: 'M' });
    const size = modules.size;
    const total = size + QUIET * 2;
    let d = '';
    for (let r = 0; r < size; r++)
      for (let c = 0; c < size; c++)
        if (modules.get(r, c) === 1) d += `M${c + QUIET} ${r + QUIET}h1v1h-1z`;
    return { total, d };
  }, [code, ref, module]);

  useEffect(() => {
    const step = (100 / COLLECT_MS) * TICK_MS;
    const t = window.setInterval(() => setPct((p) => Math.min(100, p + step)), TICK_MS);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    // Chặn mọi phím khác khi đang ở BSOD.
    const onKey = (e: KeyboardEvent) => {
      e.stopImmediatePropagation();
      if (e.key === 'Enter' || e.key.toLowerCase() === 'r') {
        e.preventDefault();
        onReboot();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onReboot]);

  const done = pct >= 100;

  return (
    <div className="bsod" role="alert">
      <div className="bsod-wrap">
        <header className="bsod-head">
          <div className="bsod-face" aria-hidden="true">:(</div>
          <h1 className="bsod-title">SomeOS đã gặp sự cố và cần khởi động lại.</h1>
          <p className="bsod-sub">
            Chúng tôi đang thu thập một số thông tin lỗi và sau đó bạn có thể khởi động lại.
          </p>

          <div className="bsod-progress" aria-label="Tiến trình thu thập thông tin lỗi">
            <div className="bsod-bar">
              <div className="bsod-fill" style={{ width: `${pct}%` }} />
            </div>
            <span className="bsod-pct">{Math.floor(pct)}%</span>
          </div>
          <p className="bsod-status">{done ? 'Đã thu thập xong. Nhấn Khởi động lại để tiếp tục.' : 'Đang thu thập thông tin lỗi...'}</p>

          {corrupt && (
            <div className="bsod-recovery">
              Tệp hệ thống cốt lõi bị hỏng. Sau khi khởi động lại, máy sẽ vào màn hình <b>Recovery</b> để cài lại SomeOS.
            </div>
          )}
        </header>

        <section className="bsod-info">
          <div className="bsod-qrbox">
            <svg
              viewBox={`0 0 ${qr.total} ${qr.total}`}
              className="bsod-qr"
              shapeRendering="crispEdges"
              role="img"
              aria-label="Mã QR thông tin lỗi"
            >
              <rect x="0" y="0" width={qr.total} height={qr.total} fill="#fff" />
              <path d={qr.d} fill="#000" />
            </svg>
          </div>

          <dl className="bsod-kv">
            <dt>Mã dừng</dt>
            <dd>{code}</dd>
            <dt>Module / Chi tiết lỗi</dt>
            <dd className="bsod-module">{module}</dd>
            <dt>Mã tham chiếu</dt>
            <dd>{ref}</dd>
          </dl>
        </section>

        <p className="bsod-hint">Để biết thêm thông tin, hãy truy cập someos://support</p>

        <div className="bsod-actions">
          <button className="bsod-btn" onClick={onReboot} autoFocus>
            Khởi động lại
          </button>
          <button className="bsod-link" onClick={() => setShowDetail((s) => !s)}>
            {showDetail ? 'Ẩn chi tiết' : 'Xem chi tiết'}
          </button>
        </div>

        {showDetail && (
          <pre className="bsod-detail">
            {`Mã dừng: ${code}\nModule: ${module}\nBắt đầu: ${startedAt}\nTham chiếu: ${ref}\nTrạng thái hệ thống: ${corrupt ? 'Hỏng (cần Recovery)' : 'Bình thường'}`}
          </pre>
        )}

        <div className="bsod-foot">Nhấn Enter hoặc R để khởi động lại.</div>
      </div>
    </div>
  );
}
