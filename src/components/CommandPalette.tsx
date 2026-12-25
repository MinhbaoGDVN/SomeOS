import { useEffect, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useShell } from '../shell/ShellContext';
import { APP_IDS, APP_META } from '../wm/appMeta';

interface Command {
  label: string;
  hint: string;
  run: () => void;
}

const PS_COMMANDS = ['help', 'ls', 'cd', 'cat', 'echo', 'date', 'whoami', 'sudo', 'psexec -s', 'taskmgr', 'bsod', 'clear'];
const WEB_PAGES: Array<[string, string]> = [
  ['Home', 'someos://home'],
  ['About', 'someos://about'],
  ['Bookmarks', 'someos://bookmarks'],
  ['History', 'someos://history'],
];

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { launch } = useShell();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setIndex(0);
    }
  }, [open]);

  if (!open) return null;

  const all: Command[] = [
    ...APP_IDS.map((id) => ({ label: `Open ${APP_META[id].title}`, hint: 'App', run: () => launch(id) })),
    ...PS_COMMANDS.map((cmd) => ({ label: `PowerShell: ${cmd}`, hint: 'Terminal', run: () => launch('terminal') })),
    ...WEB_PAGES.map(([name, url]) => ({
      label: `SomeWeb: ${name}`,
      hint: url,
      run: () => launch('browser', { data: { url } }),
    })),
  ];

  const q = query.trim().toLowerCase();
  const list = q ? all.filter((c) => `${c.label} ${c.hint}`.toLowerCase().includes(q)) : all;

  const runAt = (i: number) => {
    const cmd = list[i];
    if (!cmd) return;
    onClose();
    cmd.run();
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') onClose();
    else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIndex((i) => Math.min(i + 1, list.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      runAt(index);
    }
  };

  return (
    <div className="cp-backdrop" onPointerDown={onClose}>
      <div className="cp" role="dialog" aria-label="Command palette" onPointerDown={(e) => e.stopPropagation()}>
        <input
          className="cp-input"
          autoFocus
          placeholder="Type an app, PowerShell command or SomeWeb page..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIndex(0);
          }}
          onKeyDown={onKeyDown}
        />
        <div className="cp-list">
          {list.map((c, i) => (
            <button
              key={`${c.label}-${i}`}
              className={`cp-item${i === index ? ' on' : ''}`}
              onMouseEnter={() => setIndex(i)}
              onClick={() => runAt(i)}
            >
              <span>{c.label}</span>
              <span className="cp-hint">{c.hint}</span>
            </button>
          ))}
          {list.length === 0 && <div className="cp-empty">No matches</div>}
        </div>
      </div>
    </div>
  );
}
