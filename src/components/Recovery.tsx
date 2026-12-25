import { useEffect, useRef, useState } from 'react';
import { useVfs } from '../vfs/VfsProvider';
import { buildBackup, parseBackup, readIntegrity, reinstall, type BackupFile } from '../system/integrity';
import { Logo } from './Logo';
import { readSnapshot, restoreSnapshotAndReload } from '../system/snapshot';


const INSTALL_MS = 10000;

const FINISH_DELAY_MS = 500;


const STEPS: { upTo: number; label: string }[] = [
  { upTo: 15, label: 'Backing up configuration & checking recovery package...' },
  { upTo: 35, label: 'Formatting the system partition (C:\\)...' },
  { upTo: 65, label: 'Extracting system files (C:\\SomeOS\\System32)...' },
  { upTo: 85, label: 'Setting up ACL & account security...' },
  { upTo: 95, label: 'Restoring user data (if a backup file was chosen)...' },
  { upTo: 100, label: 'Installation complete, restarting...' },
];

const stepFor = (pct: number) => STEPS.find((s) => pct < s.upTo) ?? STEPS[STEPS.length - 1];


export function Recovery() {
  const { tree } = useVfs();
  const reason = readIntegrity()?.reason ?? 'System files are missing or corrupt';
  const snapshot = readSnapshot();
  const [restore, setRestore] = useState<BackupFile | null>(null);
  const [fileName, setFileName] = useState('');
  const [err, setErr] = useState('');
  const [installing, setInstalling] = useState(false);
  const [pct, setPct] = useState(0);
  const finished = useRef(false);

  // Install progress: runs in real time over INSTALL_MS, independent of machine speed.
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
        // Done: wait one more beat before erasing data and restarting.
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
        setErr('Invalid backup file.');
        return;
      }
      setRestore(b);
      setFileName(file.name);
      setErr('');
    } catch {
      setErr('Could not read the file.');
    }
  };

  const startInstall = () => {
    if (!window.confirm('Reinstalling SomeOS will erase all existing data. Continue?')) return;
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
          <h2>Reinstalling SomeOS...</h2>
          <div className="rec-step">{step.label}</div>
          <div className="rec-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={shown}>
            <div className="rec-fill" style={{ width: `${pct}%` }} />
          </div>
          <div className="rec-pct">{shown}%</div>
          <p className="rec-note">Please don't close the browser tab.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="rec">
      <div className="rec-card">
        <Logo size={48} />
        <h2>SomeOS cannot start</h2>
        <p className="rec-reason">Reason: {reason}</p>
        <p>
          System files in System32 are missing or corrupt. To continue, reinstall SomeOS. You can export a backup
          of user data before reinstalling.
        </p>

        <div className="rec-row">
          <button className="btn" onClick={exportBackup}>
            Export user data backup
          </button>
        </div>

        <div className="rec-row">
          <label className="btn">
            Choose backup file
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

        {snapshot && (
          <div className="rec-row">
            <button className="btn" onClick={() => restoreSnapshotAndReload()}>
              Restore last snapshot ({new Date(snapshot.at).toLocaleString()})
            </button>
          </div>
        )}
        <div className="rec-row">
          <button className="btn danger" onClick={startInstall}>
            {restore ? 'Reinstall and restore data' : 'Reinstall SomeOS (erase all data)'}
          </button>
        </div>
      </div>
    </div>
  );
}
