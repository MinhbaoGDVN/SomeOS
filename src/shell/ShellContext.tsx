import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useVfs } from '../vfs/VfsProvider';
import { useWM } from '../wm/WindowManager';
import { useSettings } from '../settings/SettingsContext';
import { useSession } from '../session/SessionContext';
import { RANK, denyMessage, type Role } from '../session/types';
import type { AppId } from '../wm/types';
import type { VfsNode } from '../vfs/types';
import { requiredForSubtree, requiredRoleFor, uid, uniqueName } from '../vfs/utils';
import { DESKTOP_ID, DOCS_ID } from '../vfs/initialFs';
import { validateName } from '../vfs/fileType';
import { sfx } from '../audio/sound';
import { markCorrupt } from '../system/integrity';
import { Bsod } from '../components/Bsod';
import { RunDialog } from '../components/RunDialog';
import { RenameDialog } from '../components/RenameDialog';
import { AccessDenied } from '../components/AccessDenied';
import { CommandPalette } from '../components/CommandPalette';
import { readSnapshot, writeSnapshot } from '../system/snapshot';

interface OpenOpts {
  data?: Record<string, string>;
  title?: string;
}

interface ShellValue {
  launch: (appId: AppId, opts?: OpenOpts) => void;
  openNode: (node: VfsNode) => void;
  newNotepad: () => void;
  resetAll: () => void;
  crash: (code: string, detail?: string) => void;
  reboot: () => void;
  openRun: () => void;
  
  authorize: (need: Role, verb: string, name: string, action: () => void) => void;
  
  switchUser: () => void;
  trashNode: (node: VfsNode) => void;
  rename: (node: VfsNode) => void;
  saveNode: (id: string, content: string, done?: () => void) => void;
  takeSnapshot: () => void;
  quickReset: () => void;
  openPalette: () => void;
}

const ShellCtx = createContext<ShellValue | null>(null);


export function ShellProvider({
  children,
  onReboot,
  onSwitchUser,
}: {
  children: ReactNode;
  onReboot: () => void;
  onSwitchUser: () => void;
}) {
  const { tree, dispatch, setSystemHandlers } = useVfs();
  const { open, closeAll } = useWM();
  const { reset: resetSettings } = useSettings();
  const { role, setRole } = useSession();
  const [bsod, setBsod] = useState<{ code: string; detail?: string } | null>(null);
  const bsodRef = useRef(false);
  bsodRef.current = bsod !== null;
  const [runOpen, setRunOpen] = useState(false);
  const [renaming, setRenaming] = useState<VfsNode | null>(null);
  const [denied, setDenied] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const createFile = (parentId: string, base: string, ext: string): { id: string; name: string } => {
    const id = uid();
    const name = uniqueName(tree, parentId, base, ext);
    dispatch({ type: 'create', node: { id, name, type: 'file', parentId, content: '' } });
    return { id, name };
  };

  const newNotepad = () => {
    const f = createFile(DESKTOP_ID, 'New document', '.txt');
    open('notepad', { data: { fileId: f.id }, title: f.name });
  };

  const openNode = (node: VfsNode) => {
    sfx.open();
    const n = node.name.toLowerCase();
    if (node.type === 'folder') open('explorer', { data: { folderId: node.id }, title: node.name });
    else if (n.endsWith('.png')) open('paint', { data: { fileId: node.id }, title: node.name });
    else if (n.endsWith('.doc.html')) open('word', { data: { fileId: node.id }, title: node.name });
    else if (n.endsWith('.csv')) open('excel', { data: { fileId: node.id }, title: node.name });
    else if (/\.(js|ts|tsx|html|css|json|md)$/.test(n)) open('code', { data: { fileId: node.id }, title: node.name });
    else open('notepad', { data: { fileId: node.id }, title: node.name });
  };

  const launch = (appId: AppId, opts?: OpenOpts) => {
    sfx.open();
    if (appId === 'notepad') newNotepad();
    else if (appId === 'word') {
      const f = createFile(DOCS_ID, 'Document', '.doc.html');
      open('word', { data: { fileId: f.id }, title: f.name });
    } else if (appId === 'excel') {
      const f = createFile(DOCS_ID, 'Spreadsheet', '.csv');
      open('excel', { data: { fileId: f.id }, title: f.name });
    } else open(appId, opts);
  };

  // Hard block: no UAC here. Only accounts with enough privilege can run it.
  const authorize = (need: Role, verb: string, name: string, action: () => void) => {
    if (RANK[role] >= RANK[need]) action();
    else setDenied(denyMessage(need, verb, name, role));
  };

  const doReset = () => {
    dispatch({ type: 'reset' });
    closeAll();
    resetSettings();
  };

  const resetAll = () => {
    if (!window.confirm('Erase all data, windows and settings, and return the system to its initial state?')) return;
    authorize('admin', 'reset all data', '', doReset);
  };

  const crash = (code: string, detail?: string) => {
    if (bsodRef.current) return;
    setRunOpen(false);
    setBsod({ code, detail });
  };

  // The VFS calls back here when an action is denied or destroys a core file.
  useEffect(() => {
    setSystemHandlers({
      onCorrupt: (info) => {
        markCorrupt(info.detail);
        crash(info.code, info.detail);
      },
      onDenied: (message) => setDenied(message),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setSystemHandlers]);

  const reboot = () => {
    setBsod(null);
    setRunOpen(false);
    closeAll();
    setRole('user');
    onReboot();
  };

  const quickReset = () => {
    const snap = readSnapshot();
    if (!snap) return;
    authorize('admin', 'restore the snapshot', '', () => dispatch({ type: 'load', tree: snap.tree }));
  };

  const takeSnapshot = () => {
    writeSnapshot(tree);
  };

  const trashNode = (node: VfsNode) => {
    authorize(requiredForSubtree(tree, node.id), 'delete', node.name, () =>
      dispatch({ type: 'trash', id: node.id }),
    );
  };

  const saveNode = (id: string, content: string, done?: () => void) => {
    const name = tree[id]?.name ?? '';
    authorize(requiredRoleFor(tree, id), 'overwrite', name, () => {
      dispatch({ type: 'update', id, content });
      done?.();
    });
  };

  const applyRename = (node: VfsNode, raw: string): string | null => {
    const name = raw.trim();
    const err = validateName(tree, node, name);
    if (err) return err;
    authorize(requiredRoleFor(tree, node.id), 'rename', node.name, () => {
      dispatch({ type: 'rename', id: node.id, name });
      setRenaming(null);
    });
    return null;
  };

  const runCmd = (raw: string): string | null => {
    const c = raw.trim().toLowerCase().replace(/\.exe$/, '');
    const table: Record<string, () => void> = {
      explorer: () => launch('explorer'),
      notepad: () => launch('notepad'),
      calc: () => launch('calc'),
      calculator: () => launch('calc'),
      taskmgr: () => launch('taskmgr'),
      code: () => launch('code'),
      word: () => launch('word'),
      excel: () => launch('excel'),
      paint: () => launch('paint'),
      cmd: () => launch('terminal'),
      powershell: () => launch('terminal'),
      minesweeper: () => launch('minesweeper'),
      music: () => launch('music'),
      settings: () => launch('settings'),
      recycle: () => launch('recycle'),
      someweb: () => launch('browser'),
      browser: () => launch('browser'),
      edge: () => launch('browser'),
      chrome: () => launch('browser'),
      bsod: () => crash('MANUALLY_INITIATED_CRASH'),
    };
    const fn = table[c];
    if (!fn) return `SomeOS cannot find '${raw.trim()}'. Check the name.`;
    setRunOpen(false);
    fn();
    return null;
  };

  // Shortcuts: Win+R (Meta+R) opens Run, Ctrl+Shift+Esc opens Task Manager.
  const launchRef = useRef(launch);
  launchRef.current = launch;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (bsodRef.current) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
        return;
      }
      if (e.metaKey && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        setRunOpen(true);
      } else if (e.ctrlKey && e.shiftKey && e.key === 'Escape') {
        e.preventDefault();
        launchRef.current('taskmgr');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const value: ShellValue = {
    launch,
    openNode,
    newNotepad,
    resetAll,
    crash,
    reboot,
    openRun: () => setRunOpen(true),
    takeSnapshot,
    quickReset,
    openPalette: () => setPaletteOpen(true),
    authorize,
    switchUser: () => {
      setRunOpen(false);
      onSwitchUser();
    },
    trashNode,
    rename: (node) => setRenaming(node),
    saveNode,
  };

  return (
    <ShellCtx.Provider value={value}>
      {children}
      {runOpen && <RunDialog onClose={() => setRunOpen(false)} onRun={runCmd} />}
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      {renaming && (
        <RenameDialog node={renaming} onCancel={() => setRenaming(null)} onSubmit={(n) => applyRename(renaming, n)} />
      )}
      {denied && <AccessDenied message={denied} onClose={() => setDenied(null)} />}
      {bsod && <Bsod code={bsod.code} detail={bsod.detail} onReboot={reboot} />}
    </ShellCtx.Provider>
  );
}

export function useShell(): ShellValue {
  const v = useContext(ShellCtx);
  if (!v) throw new Error('useShell must be used inside ShellProvider');
  return v;
}
