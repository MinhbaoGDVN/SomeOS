import { useEffect, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { useVfs } from '../vfs/VfsProvider';
import { useWM } from '../wm/WindowManager';
import { useShell } from '../shell/ShellContext';
import { useSettings } from '../settings/SettingsContext';
import { useSession } from '../session/SessionContext';
import { WindowFrame } from '../wm/WindowFrame';
import { renderApp } from '../apps';
import { childrenOf, requiredRoleFor, uid, uniqueName } from '../vfs/utils';
import { DESKTOP_ID, DOCS_ID, PICS_ID, ROOT_ID } from '../vfs/initialFs';
import { Taskbar } from './Taskbar';
import { StartMenu } from './StartMenu';
import { ActionCenter } from './ActionCenter';
import { ContextMenu, type MenuItem } from './ContextMenu';
import { AppIcon } from './AppIcon';
import { fileIcon } from './fileIcon';
import { StickyNotes, newNote, type Note } from './StickyNotes';
import { sfx } from '../audio/sound';

const NOTES_KEY = 'someos.notes.v1';

function loadNotes(): Note[] {
  try {
    const raw = JSON.parse(localStorage.getItem(NOTES_KEY) ?? '[]') as Note[];
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

interface MenuState {
  x: number;
  y: number;
  items: MenuItem[];
}

const SEP: MenuItem = { label: '', onSelect: () => {}, separator: true };

function DeskIcon(props: {
  label: string;
  glyph: ReactNode;
  selected: boolean;
  ctx?: string;
  onSelect: () => void;
  onOpen: () => void;
}) {
  const { label, glyph, selected, ctx, onSelect, onOpen } = props;
  return (
    <div className={`d-icon${selected ? ' sel' : ''}`} data-icon="" data-ctx={ctx} onPointerDown={onSelect} onDoubleClick={onOpen}>
      <div className="glyph">{glyph}</div>
      <span className="d-label">{label}</span>
    </div>
  );
}

export function Desktop({ onLock }: { onLock: () => void }) {
  const { tree, dispatch } = useVfs();
  const { windows, focusedId } = useWM();
  const { launch, openNode, resetAll, openRun, trashNode, rename } = useShell();
  const { settings, setSound } = useSettings();
  const { guard } = useSession();
  const [startOpen, setStartOpen] = useState(false);
  const [acOpen, setAcOpen] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [notes, setNotes] = useState<Note[]>(loadNotes);

  useEffect(() => {
    try {
      localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
    } catch {
      // Ignored when localStorage is full.
    }
  }, [notes]);

  const closeOverlays = () => {
    setStartOpen(false);
    setAcOpen(false);
    setMenu(null);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeOverlays();
      if (e.key === 'Meta') setStartOpen((s) => !s);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement;
    if (!t.closest('[data-overlay]')) closeOverlays();
    if (!t.closest('[data-icon]')) setSelected(null);
  };

  const createFile = (parentId: string) => {
    const id = uid();
    const name = uniqueName(tree, parentId, 'New document', '.txt');
    dispatch({ type: 'create', node: { id, name, type: 'file', parentId, content: '' } });
    sfx.notify();
  };

  const addNote = () => setNotes((ns) => [...ns, newNote(ns.length)]);
  const toggleNotes = () =>
    setNotes((ns) => {
      const anyVisible = ns.some((n) => !n.hidden);
      return ns.map((n) => ({ ...n, hidden: anyVisible }));
    });

  const onContextMenu = (e: MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const kind = (e.target as HTMLElement).closest<HTMLElement>('[data-ctx]')?.dataset.ctx;
    let items: MenuItem[];

    if (kind?.startsWith('node:')) {
      const node = tree[kind.slice(5)];
      if (!node) return;
      items = [
        { label: 'Open', onSelect: () => openNode(node) },
        { label: 'Rename', onSelect: () => rename(node) },
        SEP,
        {
          label: 'Move to Recycle Bin',
          onSelect: () => trashNode(node),
        },
      ];
    } else if (kind === 'desktop') {
      items = [
        { label: 'New document (.txt)', onSelect: () => createFile(DESKTOP_ID) },
        { label: 'New sticky note', onSelect: addNote },
        { label: 'Show / hide notes', onSelect: toggleNotes },
        { label: 'Open File Explorer', onSelect: () => launch('explorer', { data: { folderId: DESKTOP_ID }, title: 'Desktop' }) },
        { label: 'Personalization', onSelect: () => launch('settings') },
        SEP,
        { label: 'Run...  (Win+R)', onSelect: openRun },
        { label: 'Reset data', onSelect: resetAll },
      ];
    } else {
      return;
    }

    setStartOpen(false);
    setAcOpen(false);
    setMenu({ x: e.clientX, y: e.clientY, items });
  };

  const shortcuts: { id: string; label: string; glyph: ReactNode; run: () => void }[] = [
    { id: 'pc', label: 'This PC', glyph: <AppIcon appId="explorer" size={44} />, run: () => launch('explorer', { data: { folderId: ROOT_ID }, title: 'This PC' }) },
    { id: 'docs', label: 'Documents', glyph: <AppIcon appId="explorer" size={44} />, run: () => launch('explorer', { data: { folderId: DOCS_ID }, title: 'Documents' }) },
    { id: 'pics', label: 'Pictures', glyph: <AppIcon appId="explorer" size={44} />, run: () => launch('explorer', { data: { folderId: PICS_ID }, title: 'Pictures' }) },
    { id: 'bin', label: 'Recycle Bin', glyph: <AppIcon appId="recycle" size={44} />, run: () => launch('recycle') },
    { id: 'paint', label: 'Paint', glyph: <AppIcon appId="paint" size={44} />, run: () => launch('paint') },
    { id: 'calc', label: 'Calculator', glyph: <AppIcon appId="calc" size={44} />, run: () => launch('calc') },
    { id: 'mine', label: 'Minesweeper', glyph: <AppIcon appId="minesweeper" size={44} />, run: () => launch('minesweeper') },
    { id: 'music', label: 'Music', glyph: <AppIcon appId="music" size={44} />, run: () => launch('music') },
    { id: 'settings', label: 'Settings', glyph: <AppIcon appId="settings" size={44} />, run: () => launch('settings') },
    { id: 'code', label: 'VS Code', glyph: <AppIcon appId="code" size={44} />, run: () => launch('code') },
    { id: 'word', label: 'Word', glyph: <AppIcon appId="word" size={44} />, run: () => launch('word') },
    { id: 'excel', label: 'Excel', glyph: <AppIcon appId="excel" size={44} />, run: () => launch('excel') },
    { id: 'term', label: 'PowerShell', glyph: <AppIcon appId="terminal" size={44} />, run: () => launch('terminal') },
    { id: 'browser', label: 'SomeWeb', glyph: <AppIcon appId="browser" size={44} />, run: () => launch('browser') },
    { id: 'tm', label: 'Task Manager', glyph: <AppIcon appId="taskmgr" size={44} />, run: () => launch('taskmgr') },
  ];

  const deskFiles = childrenOf(tree, DESKTOP_ID);

  return (
    <div className="desktop wallpaper" onPointerDown={onPointerDown} onContextMenu={onContextMenu}>
      <div className="desk-area" data-ctx="desktop">
        <div className="desk-icons">
          {shortcuts.map((s) => (
            <DeskIcon key={s.id} label={s.label} glyph={s.glyph} selected={selected === s.id} onSelect={() => setSelected(s.id)} onOpen={s.run} />
          ))}
          {deskFiles.map((n) => (
            <DeskIcon
              key={n.id}
              label={n.name}
              glyph={fileIcon(n.name, n.type, 38)}
              ctx={`node:${n.id}`}
              selected={selected === n.id}
              onSelect={() => setSelected(n.id)}
              onOpen={() => openNode(n)}
            />
          ))}
        </div>

        <StickyNotes notes={notes} setNotes={setNotes} />

        {windows.map((w) => (
          <WindowFrame key={w.id} win={w} focused={w.id === focusedId}>
            {renderApp(w)}
          </WindowFrame>
        ))}
      </div>

      {startOpen && <StartMenu onLock={onLock} onDone={() => setStartOpen(false)} />}
      {acOpen && <ActionCenter brightness={brightness} onBrightness={setBrightness} sound={settings.sound} onSound={setSound} />}
      {menu && <ContextMenu x={menu.x} y={menu.y} items={menu.items} onClose={() => setMenu(null)} />}

      <div className="brightness" style={{ opacity: ((100 - brightness) / 100) * 0.85 }} />

      <Taskbar
        startOpen={startOpen}
        acOpen={acOpen}
        onToggleStart={() => {
          sfx.click();
          setAcOpen(false);
          setMenu(null);
          setStartOpen((s) => !s);
        }}
        onToggleAc={() => {
          sfx.click();
          setStartOpen(false);
          setMenu(null);
          setAcOpen((s) => !s);
        }}
      />
    </div>
  );
}

