import { useEffect, useState, type KeyboardEvent } from 'react';
import { useVfs } from '../vfs/VfsProvider';
import { useShell } from '../shell/ShellContext';
import { Icon } from '../components/Icon';

export function Notepad({ fileId }: { fileId?: string }) {
  const { tree } = useVfs();
  const { saveNode } = useShell();
  const node = fileId ? tree[fileId] : undefined;
  const [text, setText] = useState(node?.content ?? '');
  const [saved, setSaved] = useState(true);

  useEffect(() => {
    setText(node?.content ?? '');
    setSaved(true);
    // Reload only when switching to another file.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node?.id]);

  if (!node) return <div className="np-msg">File not found.</div>;

  // Permission checks and core-file protection live in saveNode.
  const save = () => {
    if (!node) return;
    saveNode(node.id, text, () => setSaved(true));
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      save();
    }
  };

  return (
    <div className="notepad">
      <div className="np-bar">
        <button className="btn ghost" onClick={save} disabled={saved}>
          <Icon name="check" /> Save
        </button>
        <span className="np-state">{saved ? 'Saved' : 'Unsaved'} · Ctrl+S</span>
      </div>
      <textarea
        className="np-text"
        value={text}
        spellCheck={false}
        onChange={(e) => {
          setText(e.target.value);
          setSaved(false);
        }}
        onKeyDown={onKey}
      />
    </div>
  );
}
