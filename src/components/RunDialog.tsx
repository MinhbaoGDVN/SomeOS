import { useState } from 'react';
import { Icon } from './Icon';

export function RunDialog({ onClose, onRun }: { onClose: () => void; onRun: (cmd: string) => string | null }) {
  const [cmd, setCmd] = useState('');
  const [err, setErr] = useState('');

  const submit = () => {
    if (!cmd.trim()) return;
    const e = onRun(cmd);
    if (e) setErr(e);
    else onClose();
  };

  return (
    <div className="modal-backdrop" onPointerDown={onClose}>
      <div className="modal run" onPointerDown={(e) => e.stopPropagation()}>
        <div className="modal-title">
          <Icon name="run" size={18} /> Run
        </div>
        <p>
          Enter an app name: explorer, notepad, calc, taskmgr, code, word, excel, paint, someweb, settings, music, bsod.
        </p>
        <input
          className="input"
          autoFocus
          value={cmd}
          spellCheck={false}
          onChange={(e) => {
            setCmd(e.target.value);
            setErr('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit();
            if (e.key === 'Escape') onClose();
          }}
        />
        {err && <div className="modal-error">{err}</div>}
        <div className="modal-actions">
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" onClick={submit}>
            OK
          </button>
        </div>
      </div>
    </div>
  );
}
