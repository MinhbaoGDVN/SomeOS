import { useEffect, useState, type KeyboardEvent } from 'react';
import { useVfs } from '../vfs/VfsProvider';
import { useShell } from '../shell/ShellContext';
import { childrenOf, pathOf, requiredRoleFor, resolvePath, uid, uniqueName } from '../vfs/utils';
import { DESKTOP_ID, DOCS_ID, MUSIC_ID, PICS_ID, ROOT_ID } from '../vfs/initialFs';
import { Icon, type IconName } from '../components/Icon';
import { fileIcon } from '../components/fileIcon';
import { sfx } from '../audio/sound';

const QUICK: { id: string; label: string; icon: IconName }[] = [
  { id: DESKTOP_ID, label: 'Desktop', icon: 'folder' },
  { id: DOCS_ID, label: 'Documents', icon: 'folder' },
  { id: PICS_ID, label: 'Pictures', icon: 'image' },
  { id: MUSIC_ID, label: 'Music', icon: 'music' },
  { id: ROOT_ID, label: 'This PC', icon: 'pc' },
];

export function FileExplorer({ folderId }: { folderId: string }) {
  const { tree, dispatch } = useVfs();
  const { openNode, launch, trashNode, rename, authorize } = useShell();
  const [cwd, setCwd] = useState(folderId);
  const [history, setHistory] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');

  const cwdId = tree[cwd] ? cwd : ROOT_ID;
  const items = childrenOf(tree, cwdId);

  useEffect(() => {
    setAddress(pathOf(tree, cwdId));
    // Sync the address bar only when the folder changes, not while the user is typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cwdId]);

  const navigate = (id: string) => {
    if (id === cwdId) return;
    setHistory((h) => [...h, cwdId]);
    setCwd(id);
    setSelected(null);
    setError('');
  };

  const back = () => {
    const prev = history[history.length - 1];
    if (!prev) return;
    setHistory(history.slice(0, -1));
    setCwd(prev);
    setSelected(null);
  };

  const up = () => {
    const parent = tree[cwdId]?.parentId;
    if (parent) navigate(parent);
  };

  const goAddress = () => {
    const id = resolvePath(tree, cwdId, address);
    if (!id) {
      sfx.error();
      setError(`SomeOS cannot find '${address}'. Check the path name.`);
      return;
    }
    const node = tree[id];
    if (node.type === 'folder') navigate(id);
    else openNode(node);
    setError('');
  };

  const doNewFile = () => {
    const id = uid();
    const name = uniqueName(tree, cwdId, 'New document', '.txt');
    dispatch({ type: 'create', node: { id, name, type: 'file', parentId: cwdId, content: '' } });
    setSelected(id);
    sfx.notify();
  };

  // Creating files in system folders also needs the matching privilege (UAC grants it for this action only).
  const newFile = () => authorize(requiredRoleFor(tree, cwdId), 'create file in', pathOf(tree, cwdId), doNewFile);

  const trashSelected = () => {
    const n = selected ? tree[selected] : undefined;
    if (!n) return;
    trashNode(n);
    setSelected(null);
  };

  const openSelected = () => {
    const n = selected ? tree[selected] : undefined;
    if (n) openNode(n);
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const n = selected ? tree[selected] : undefined;
    if (e.key === 'F2' && n) {
      e.preventDefault();
      rename(n);
    } else if (e.key === 'Delete' && n) {
      e.preventDefault();
      trashNode(n);
    }
  };

  return (
    <div className="explorer" tabIndex={0} onKeyDown={onKey}>
      <div className="ex-ribbon">
        <button className="btn ghost" onClick={back} disabled={!history.length} title="Back">
          <Icon name="back" />
        </button>
        <button className="btn ghost" onClick={up} disabled={!tree[cwdId]?.parentId} title="Up one level">
          <Icon name="up" />
        </button>
        <span className="sep" />
        <button className="btn ghost" onClick={newFile}>
          <Icon name="plus" /> New file
        </button>
        <button className="btn ghost" onClick={openSelected} disabled={!selected}>
          <Icon name="eye" /> Open
        </button>
        <button className="btn ghost" onClick={() => selected && tree[selected] && rename(tree[selected])} disabled={!selected} title="Rename (F2)">
          <Icon name="file" /> Rename
        </button>
        <button className="btn ghost" onClick={trashSelected} disabled={!selected} title="Delete (Delete key)">
          <Icon name="bin" /> Delete
        </button>
        <button className="btn ghost" onClick={() => launch('recycle')}>
          <Icon name="undo" /> Recycle Bin
        </button>
      </div>

      <div className="ex-address">
        <Icon name="folder" size={14} className="ico-folder" />
        <input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') goAddress();
          }}
          spellCheck={false}
        />
      </div>
      {error && <div className="ex-error">{error}</div>}

      <div className="ex-body">
        <aside className="ex-side">
          {QUICK.map((q) => (
            <button key={q.id} className={`side-item${cwdId === q.id ? ' on' : ''}`} onClick={() => navigate(q.id)}>
              <Icon name={q.icon} size={14} />
              {q.label}
            </button>
          ))}
        </aside>

        <div
          className="ex-main"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          {items.length === 0 && <div className="ex-empty">This folder is empty.</div>}
          <div className="ex-grid">
            {items.map((n) => (
              <button
                key={n.id}
                className={`ex-item${selected === n.id ? ' sel' : ''}`}
                onPointerDown={() => setSelected(n.id)}
                onDoubleClick={() => openNode(n)}
              >
                {fileIcon(n.name, n.type, 34)}
                <span className="ex-name">{n.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="ex-status">
        {items.length} items{selected ? ' · 1 item selected' : ''}
      </div>
    </div>
  );
}
