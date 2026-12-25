import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { isCorrupt } from '../system/integrity';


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


const QUIET = 4;


export function Bsod({ code, detail, onReboot }: { code: string; detail?: string; onReboot: () => void }) {
  const [pct, setPct] = useState(0);
  const [showDetail, setShowDetail] = useState(false);
  const [copied, setCopied] = useState(false);
  const [mountedAt] = useState(() => Date.now());
  const [startedAt] = useState(() => new Date().toISOString());
  const corrupt = isCorrupt();
  const module = detail ?? 'kernel.someos';
  const ref = useMemo(() => '0x' + hash(code + module).toString(16).toUpperCase().padStart(8, '0'), [code, module]);

  // Real QR matrix (error correction M) containing the error info for phone scanning.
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
    // Block all other keys while on the BSOD.
    const onKey = (e: KeyboardEvent) => {
      e.stopImmediatePropagation();
      if (Date.now() - mountedAt < 600) return;
      if (e.key === 'Enter' || e.key.toLowerCase() === 'r') {
        e.preventDefault();
        onReboot();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onReboot, mountedAt]);

  const copyCode = () => {
    const done = () => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    };
    if (navigator.clipboard) navigator.clipboard.writeText(code).then(done, done);
    else done();
  };

  const downloadLog = () => {
    const text = [
      'SomeOS crash report',
      '===================',
      `Stop code: ${code}`,
      `Module: ${module}`,
      `Reference: ${ref}`,
      `Started: ${startedAt}`,
      `Saved: ${new Date().toISOString()}`,
      `System state: ${corrupt ? 'Corrupt (Recovery needed)' : 'Normal'}`,
      `Browser: ${navigator.userAgent}`,
      '',
    ].join('\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `someos-crash-${ref}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const done = pct >= 100;

  return (
    <div className="bsod" role="alert">
      <div className="bsod-wrap">
        <header className="bsod-head">
          <div className="bsod-face" aria-hidden="true">:(</div>
          <h1 className="bsod-title">SomeOS ran into a problem and needs to restart.</h1>
          <p className="bsod-sub">
            We are collecting some error information. You can restart afterwards.
          </p>

          <div className="bsod-progress" aria-label="Error collection progress">
            <div className="bsod-bar">
              <div className="bsod-fill" style={{ width: `${pct}%` }} />
            </div>
            <span className="bsod-pct">{Math.floor(pct)}%</span>
          </div>
          <p className="bsod-status">{done ? 'Collection complete. Press Restart to continue.' : 'Collecting error information...'}</p>

          {corrupt && (
            <div className="bsod-recovery">
              Core system files are corrupt. After restarting, the machine will open the <b>Recovery</b> screen to reinstall SomeOS.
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
              aria-label="Error info QR code"
            >
              <rect x="0" y="0" width={qr.total} height={qr.total} fill="#fff" />
              <path d={qr.d} fill="#000" />
            </svg>
          </div>

          <dl className="bsod-kv">
            <dt>Stop code</dt>
            <dd>{code}</dd>
            <dt>Module / Error details</dt>
            <dd className="bsod-module">{module}</dd>
            <dt>Reference code</dt>
            <dd>{ref}</dd>
          </dl>
        </section>

        <p className="bsod-hint">For more information, visit someos://support</p>

        <div className="bsod-actions">
          <button className="bsod-btn" onClick={onReboot}>
            Restart
          </button>
          <button className="bsod-link" onClick={copyCode}>
            {copied ? 'Copied' : 'Copy error code'}
          </button>
          <button className="bsod-link" onClick={downloadLog}>
            Download error log (.txt)
          </button>
          <button className="bsod-link" onClick={() => setShowDetail((s) => !s)}>
            {showDetail ? 'Hide details' : 'View details'}
          </button>
        </div>

        {showDetail && (
          <pre className="bsod-detail">
            {`Stop code: ${code}\nModule: ${module}\nStarted: ${startedAt}\nReference: ${ref}\nSystem state: ${corrupt ? 'Corrupt (Recovery needed)' : 'Normal'}`}
          </pre>
        )}

        <div className="bsod-foot">Press Enter or R to restart.</div>
      </div>
    </div>
  );
}
