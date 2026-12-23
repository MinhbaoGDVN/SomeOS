import { useEffect, useRef, useState } from 'react';
import { useWM } from '../wm/WindowManager';
import { useSession } from '../session/SessionContext';
import { ROLE_LABEL, type Role } from '../session/types';
import { useShell } from '../shell/ShellContext';
import { AppIcon } from '../components/AppIcon';
import { APP_META } from '../wm/appMeta';

type Tab = 'proc' | 'perf' | 'users';

interface Bg {
  id: string;
  name: string;
  desc: string;
  running: boolean;
  cpu: number;
  ram: number;
  critical?: boolean;
}

interface Stat {
  cpu: number;
  ram: number;
}

const BG_INIT: Bg[] = [
  { id: 'shell', name: 'SomeShell.exe', desc: 'Vỏ hệ điều hành', running: true, cpu: 2.0, ram: 48.0, critical: true },
  { id: 'audio', name: 'AudioSvc.exe', desc: 'Dịch vụ âm thanh', running: true, cpu: 1.0, ram: 22.0 },
  { id: 'vfs', name: 'VfsDaemon.exe', desc: 'Đồng bộ VFS và localStorage', running: true, cpu: 1.0, ram: 31.0 },
];

const HIST = 60;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const push = (arr: number[], v: number) => [...arr.slice(-(HIST - 1)), v];
const last = (arr: number[]) => arr[arr.length - 1] ?? 0;

/** Số liệu hiển thị nguyên bản, không làm tròn. */
const raw = (n: number) => String(n);

function Graph({ data, max, color, label, value }: { data: number[]; max: number; color: string; label: string; value: string }) {
  const W = 300;
  const H = 80;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * W},${H - (clamp(v, 0, max) / max) * H}`).join(' ');
  return (
    <div className="tm-graph">
      <div className="tm-gh">
        <span>{label}</span>
        <b className="tm-num">{value}</b>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="tm-svg">
        <polygon points={`0,${H} ${pts} ${W},${H}`} fill={color} opacity="0.18" />
        <polyline points={pts} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

export function TaskManager() {
  const [tab, setTab] = useState<Tab>('proc');
  const { windows, close } = useWM();
  const { role, setRole, guard } = useSession();
  const { crash, launch } = useShell();
  const [bg, setBg] = useState<Bg[]>(BG_INIT);
  const [winStats, setWinStats] = useState<Record<string, Stat>>({});
  const [cpuH, setCpuH] = useState<number[]>(() => Array(HIST).fill(8));
  const [ramH, setRamH] = useState<number[]>(() => Array(HIST).fill(900));
  const [stoH, setStoH] = useState<number[]>(() => Array(HIST).fill(0));
  const [netH, setNetH] = useState<number[]>(() => Array(HIST).fill(20));
  const [storageKb, setStorageKb] = useState(0);

  // Ref để interval luôn đọc số liệu mới nhất.
  const live = useRef({ ids: [] as string[], stats: winStats, bg });
  live.current = { ids: windows.map((w) => w.id), stats: winStats, bg };

  useEffect(() => {
    const t = window.setInterval(() => {
      const { ids, stats, bg: list } = live.current;
      const winCpu = ids.reduce((s, id) => s + (stats[id]?.cpu ?? 0), 0);
      const winRam = ids.reduce((s, id) => s + (stats[id]?.ram ?? 0), 0);
      const bgCpu = list.reduce((s, b) => s + (b.running ? b.cpu : 0), 0);
      const bgRam = list.reduce((s, b) => s + (b.running ? b.ram : 0), 0);
      const cpu = clamp(4 + winCpu + bgCpu + rnd(-1, 2), 0, 100);
      const ramMb = 900 + winRam + bgRam + rnd(-6, 6);
      let bytes = 0;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) ?? '';
        bytes += (k.length + (localStorage.getItem(k)?.length ?? 0)) * 2;
      }
      setCpuH((h) => push(h, cpu));
      setRamH((h) => push(h, ramMb));
      setStoH((h) => push(h, (bytes / (5 * 1024 * 1024)) * 100));
      setNetH((h) => push(h, rnd(5, 140)));
      setStorageKb(bytes / 1024);
      setWinStats((prev) => {
        const next: Record<string, Stat> = { ...prev };
        for (const id of ids) {
          const p = prev[id] ?? { cpu: rnd(0.2, 4), ram: rnd(30, 120) };
          next[id] = { cpu: clamp(p.cpu + rnd(-0.4, 0.4), 0, 30), ram: Math.max(8, p.ram + rnd(-1.2, 1.2)) };
        }
        return next;
      });
      setBg((bs) =>
        bs.map((b) => (b.running ? { ...b, cpu: clamp(b.cpu + rnd(-0.5, 0.5), 0, 20), ram: Math.max(10, b.ram + rnd(-1.5, 1.5)) } : b)),
      );
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  const setRunning = (id: string, running: boolean) =>
    setBg((bs) => bs.map((b) => (b.id === id ? { ...b, running, cpu: running ? b.cpu : 0 } : b)));

  const endBg = (b: Bg) => {
    if (b.critical) guard('SYSTEM', () => crash('CRITICAL_PROCESS_DIED', b.name), `Kết thúc ${b.name}`);
    else guard('admin', () => setRunning(b.id, false), `Kết thúc ${b.name}`);
  };

  const tabBtn = (t: Tab, label: string) => (
    <button className={`tm-tab${tab === t ? ' on' : ''}`} onClick={() => setTab(t)}>
      {label}
    </button>
  );

  const userBtn = (r: Role, label: string, need: Role) => (
    <button
      className={`btn${role === r ? ' primary' : ''}`}
      onClick={() => guard(need, () => {}, `Chuyển sang ${label}`, true)}
    >
      {label}
    </button>
  );

  return (
    <div className="tm">
      <div className="tm-tabs">
        {tabBtn('proc', 'Tiến trình')}
        {tabBtn('perf', 'Hiệu năng')}
        {tabBtn('users', 'Người dùng')}
      </div>

      {tab === 'proc' && (
        <div className="tm-body">
          <div className="tm-row tm-head">
            <span>Tên</span>
            <span>CPU</span>
            <span>RAM</span>
            <span>Thao tác</span>
          </div>
          {windows.map((w) => {
            const s = winStats[w.id] ?? { cpu: 0, ram: 0 };
            return (
              <div key={w.id} className="tm-row">
                <span className="tm-name">
                  <AppIcon appId={w.appId} size={20} />
                  {APP_META[w.appId].exe}
                </span>
                <span className="tm-num">{raw(s.cpu)}%</span>
                <span className="tm-num">{raw(s.ram)} MB</span>
                <span className="tm-actions">
                  <button className="btn" onClick={() => close(w.id)}>
                    Kết thúc tác vụ
                  </button>
                  <button
                    className="btn ghost"
                    onClick={() => {
                      close(w.id);
                      launch(w.appId);
                    }}
                  >
                    Khởi động lại
                  </button>
                </span>
              </div>
            );
          })}
          {windows.length === 0 && <div className="tm-empty">Không có ứng dụng nào đang mở.</div>}

          <div className="tm-sep">Tiến trình nền</div>
          {bg.map((b) => (
            <div key={b.id} className={`tm-row${b.running ? '' : ' stopped'}`}>
              <span className="tm-name">{b.name}</span>
              <span className="tm-num">{b.running ? `${raw(b.cpu)}%` : '—'}</span>
              <span className="tm-num">{b.running ? `${raw(b.ram)} MB` : '—'}</span>
              <span className="tm-actions">
                {b.running ? (
                  <button className="btn" onClick={() => endBg(b)}>
                    Kết thúc
                  </button>
                ) : (
                  <button className="btn" onClick={() => setRunning(b.id, true)}>
                    Khởi động
                  </button>
                )}
                <span className="tm-desc">{b.desc}</span>
              </span>
            </div>
          ))}
        </div>
      )}

      {tab === 'perf' && (
        <div className="tm-body tm-perf">
          <Graph data={cpuH} max={100} color="#38bdf8" label="CPU" value={`${raw(last(cpuH))}%`} />
          <Graph data={ramH} max={16384} color="#a78bfa" label="RAM" value={`${raw(last(ramH))} MB / 16384 MB`} />
          <Graph data={stoH} max={100} color="#34d399" label="VFS Storage (localStorage)" value={`${raw(storageKb)} KB / 5120 KB`} />
          <Graph data={netH} max={150} color="#fb923c" label="Mạng (giả lập)" value={`${raw(last(netH))} KB/s`} />
        </div>
      )}

      {tab === 'users' && (
        <div className="tm-body tm-users">
          <div className="tm-current">
            Quyền hiện tại: <b>{ROLE_LABEL[role]}</b>
          </div>
          <div className="tm-user-row">
            {userBtn('admin', 'Administrator', 'admin')}
            {userBtn('SYSTEM', 'SYSTEM', 'SYSTEM')}
          </div>
          <p className="tm-note">Nâng quyền sẽ hiện hộp thoại UAC. Quay về user nên dùng Settings &gt; Security (cần mật khẩu).</p>
        </div>
      )}
    </div>
  );
}
