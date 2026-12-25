import { useState } from 'react';
import { useVfs } from '../vfs/VfsProvider';
import { useShell } from '../shell/ShellContext';
import { Icon } from '../components/Icon';

export function RecycleBin() {
  const { tree, dispatch } = useVfs();
  const { openNode, authorize } = useShell();
  const [selected, setSelected] = useState<string | null>(null);
  const [confirmEmpty, setConfirmEmpty] = useState(false);

  const items = Object.values(tree)
    .filter((n) => n.deleted)
    .sort((a, b) => a.name.localeCompare(b.name));
  const sel = selected ? tree[selected] : undefined;

  const restore = () => {
    if (!sel) return;
    dispatch({ type: 'restore', id: sel.id });
    setSelected(null);
  };

  // Permanent delete needs Administrator. Core files are blocked at the VFS layer.
  const purge = () => {
    if (!sel) return;
    const id = sel.id;
    authorize('admin', 'permanently delete', sel.name, () => {
      dispatch({ type: 'purge', id });
      setSelected(null);
    });
  };

  const emptyBin = () => {
    const ids = items.map((n) => n.id);
    authorize('admin', 'empty the Recycle Bin', '', () => {
      ids.forEach((id) => dispatch({ type: 'purge', id }));
      setConfirmEmpty(false);
      setSelected(null);
    });
  };

  return (
    <div className="rb">
      <div className="ex-ribbon">
        <button className="btn ghost" onClick={restore} disabled={!sel}>
          <Icon name="undo" /> Restore
        </button>
        <button className="btn ghost" disabled={!sel || sel.type !== 'file'} onClick={() => sel && openNode(sel)}>
          <Icon name="eye" /> Xem
        </button>
        <button className="btn ghost" onClick={purge} disabled={!sel}>
          <Icon name="close" /> Delete permanently
        </button>
        <span className="sep" />
        {confirmEmpty ? (
          <>
            <span className="warn">Permanently delete everything?</span>
            <button className="btn danger" onClick={emptyBin}>Yes</button>
            <button className="btn ghost" onClick={() => setConfirmEmpty(false)}>No</button>
          </>
        ) : (
          <button className="btn ghost" disabled={!items.length} onClick={() => setConfirmEmpty(true)}>
            Empty Recycle Bin
          </button>
        )}
      </div>

      <div
        className="ex-main rb-list"
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) setSelected(null);
        }}
      >
        {items.length === 0 && <div className="ex-empty">Recycle Bin is empty.</div>}
        {items.map((n) => (
          <button
            key={n.id}
            className={`rb-row${selected === n.id ? ' sel' : ''}`}
            onPointerDown={() => setSelected(n.id)}
            onDoubleClick={() => {
              if (n.type === 'file') openNode(n);
            }}
          >
            <Icon name={n.type === 'folder' ? 'folder' : 'file'} size={16} />
            <span className="rb-name">{n.name}</span>
            <span className="rb-meta">{n.type === 'folder' ? 'Folder' : 'Text file'}</span>
          </button>
        ))}
      </div>

      <div className="ex-status">{items.length} items</div>
    </div>
  );
}
