import { useState } from 'react';
import type { VfsNode } from '../vfs/types';
import { appFor, extOf } from '../vfs/fileType';
import { APP_META } from '../wm/appMeta';
import { Icon } from './Icon';

export function RenameDialog({
  node,
  onCancel,
  onSubmit,
}: {
  node: VfsNode;
  onCancel: () => void;
  onSubmit: (name: string) => string | null;
}) {
  const [name, setName] = useState(node.name);
  const [err, setErr] = useState('');
  const next = name.trim();
  const extChanged = extOf(node.name) !== extOf(next);
  const appChanged = appFor(node.name) !== appFor(next);

  const submit = () => {
    const e = onSubmit(name);
    if (e) setErr(e);
  };

  return (
    <div className="modal-backdrop" onPointerDown={onCancel}>
      <div className="modal rn" role="dialog" aria-label="Rename" onPointerDown={(e) => e.stopPropagation()}>
        <div className="modal-title">
          <Icon name="file" size={16} /> Rename
        </div>
        <input
          className="input"
          autoFocus
          value={name}
          spellCheck={false}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            setName(e.target.value);
            setErr('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit();
            if (e.key === 'Escape') onCancel();
          }}
        />
        {extChanged && (
          <div className="rn-warn">
            Change extension "{extOf(node.name) || 'no extension'}" to "{extOf(next) || 'no extension'}".
            {appChanged && (
              <>
                {' '}The default app will change from <b>{APP_META[appFor(node.name)].title}</b> to{' '}
                <b>{APP_META[appFor(next)].title}</b>.
              </>
            )}
          </div>
        )}
        {err && <div className="modal-error">{err}</div>}
        <div className="modal-actions">
          <button className="btn" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn primary" onClick={submit} disabled={!next}>
            Rename
          </button>
        </div>
      </div>
    </div>
  );
}
