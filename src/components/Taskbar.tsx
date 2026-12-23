import { useState, type KeyboardEvent } from 'react';
import { Icon } from './Icon';
import { AppIcon } from './AppIcon';
import { Logo } from './Logo';
import { useWM } from '../wm/WindowManager';
import { useVfs } from '../vfs/VfsProvider';
import { useShell } from '../shell/ShellContext';
import { APP_IDS, APP_META } from '../wm/appMeta';
import { fmtDate, fmtTime, useClock } from './useClock';

export function Taskbar({
  startOpen,
  acOpen,
  onToggleStart,
  onToggleAc,
}: {
  startOpen: boolean;
  acOpen: boolean;
  onToggleStart: () => void;
  onToggleAc: () => void;
}) {
  const { windows, focusedId, focus, update } = useWM();
  const { tree } = useVfs();
  const { launch, openNode } = useShell();
  const now = useClock();
  const [q, setQ] = useState('');

  const query = q.trim().toLowerCase();
  const appHits = query ? APP_IDS.filter((id) => APP_META[id].title.toLowerCase().includes(query)) : [];
  const fileHits = query
    ? Object.values(tree)
        .filter((n) => !n.deleted && n.name.toLowerCase().includes(query))
        .slice(0, 6)
    : [];

  const onSearchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && appHits[0]) {
      launch(appHits[0]);
      setQ('');
    }
    if (e.key === 'Escape') setQ('');
  };

  return (
    <div className="taskbar" data-ctx="none">
      <button className={`start-btn${startOpen ? ' on' : ''}`} data-overlay onClick={onToggleStart} aria-label="Start" title="Start">
        <Logo size={22} />
      </button>

      <div className="search">
        <Icon name="search" size={14} />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onBlur={() => setQ('')}
          onKeyDown={onSearchKey}
          placeholder="Tìm kiếm"
          spellCheck={false}
        />
      </div>

      {query && (
        <div className="search-pop" data-overlay onMouseDown={(e) => e.preventDefault()}>
          {appHits.map((id) => (
            <button
              key={id}
              className="pop-item"
              onClick={() => {
                launch(id);
                setQ('');
              }}
            >
              <AppIcon appId={id} size={24} />
              {APP_META[id].title}
            </button>
          ))}
          {fileHits.map((n) => (
            <button
              key={n.id}
              className="pop-item"
              onClick={() => {
                openNode(n);
                setQ('');
              }}
            >
              <Icon name={n.type === 'folder' ? 'folder' : 'file'} size={20} />
              {n.name}
            </button>
          ))}
          {!appHits.length && !fileHits.length && <div className="pop-empty">Không có kết quả</div>}
        </div>
      )}

      <div className="tasks">
        {windows.map((w) => {
          const active = focusedId === w.id;
          const cls = `task${active ? ' active' : ' open'}${w.minimized ? ' min' : ''}`;
          return (
            <button
              key={w.id}
              className={cls}
              title={w.title}
              aria-label={w.title}
              onClick={() => {
                if (w.minimized) focus(w.id);
                else if (active) update(w.id, { minimized: true });
                else focus(w.id);
              }}
            >
              <AppIcon appId={w.appId} size={26} />
            </button>
          );
        })}
      </div>

      <div className="tray">
        <div className="tray-icons">
          <Icon name="wifi" size={15} />
          <Icon name="volume" size={15} />
          <Icon name="battery" size={15} />
        </div>
        <button className={`clock${acOpen ? ' on' : ''}`} data-overlay onClick={onToggleAc} title="Trung tâm thông báo">
          <span>{fmtTime(now)}</span>
          <span>{fmtDate(now)}</span>
        </button>
      </div>
    </div>
  );
}
