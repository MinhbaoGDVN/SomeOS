import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useVfs } from '../vfs/VfsProvider';
import { DOCS_ID } from '../vfs/initialFs';
import { uid, uniqueName } from '../vfs/utils';
import { ROWS, COLS, colName, addr, computeGrid, emptyGrid, parseCsv, toCsv } from './formula';
import { sfx } from '../audio/sound';

export function SpreadsheetApp({ fileId }: { fileId?: string }) {
  const { tree, dispatch } = useVfs();
  const [grid, setGrid] = useState<string[][]>(() => {
    const src = fileId ? tree[fileId]?.content : undefined;
    return src ? parseCsv(src) : emptyGrid();
  });
  const [sel, setSel] = useState({ r: 0, c: 0 });
  const [editing, setEditing] = useState(false);
  const [buf, setBuf] = useState('');
  const [savedId, setSavedId] = useState(fileId);
  const [dirty, setDirty] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const display = useMemo(() => computeGrid(grid), [grid]);

  useEffect(() => {
    if (!editing) return;
    const el = inputRef.current;
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, [editing]);

  const moveTo = (r: number, c: number) =>
    setSel({ r: Math.max(0, Math.min(ROWS - 1, r)), c: Math.max(0, Math.min(COLS - 1, c)) });

  const beginEdit = (init?: string) => {
    setBuf(init ?? grid[sel.r][sel.c]);
    setEditing(true);
  };

  const commit = (dr = 0, dc = 0) => {
    if (editing) {
      const v = buf;
      const { r, c } = sel;
      setGrid((g) => {
        const n = g.map((row) => row.slice());
        n[r][c] = v;
        return n;
      });
      setDirty(true);
    }
    setEditing(false);
    moveTo(sel.r + dr, sel.c + dc);
  };

  const cancel = () => setEditing(false);

  const selectCell = (r: number, c: number) => {
    if (editing) commit();
    moveTo(r, c);
  };

  const save = () => {
    const csv = toCsv(grid);
    if (savedId && tree[savedId]) {
      dispatch({ type: 'update', id: savedId, content: csv });
    } else {
      const id = uid();
      const name = uniqueName(tree, DOCS_ID, 'Spreadsheet', '.csv');
      dispatch({ type: 'create', node: { id, name, type: 'file', parentId: DOCS_ID, content: csv } });
      setSavedId(id);
    }
    setDirty(false);
    sfx.notify();
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      save();
      return;
    }
    if (editing) return;
    const { r, c } = sel;
    if (e.key === 'ArrowUp') moveTo(r - 1, c);
    else if (e.key === 'ArrowDown' || e.key === 'Enter') moveTo(r + 1, c);
    else if (e.key === 'ArrowLeft') moveTo(r, c - 1);
    else if (e.key === 'ArrowRight' || e.key === 'Tab') moveTo(r, c + 1);
    else if (e.key === 'F2') beginEdit();
    else if (e.key === 'Delete' || e.key === 'Backspace') {
      setGrid((g) => {
        const n = g.map((row) => row.slice());
        n[r][c] = '';
        return n;
      });
      setDirty(true);
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) beginEdit(e.key);
    else return;
    e.preventDefault();
  };

  const onFormulaKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commit(1, 0);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      commit(0, 1);
    } else if (e.key === 'Escape') {
      cancel();
      inputRef.current?.blur();
    }
  };

  const rawSel = grid[sel.r][sel.c];

  return (
    <div className="xl" onKeyDown={onKey} tabIndex={0}>
      <div className="xl-toolbar">
        <button className="btn ghost" onClick={save}>
          Save (Ctrl+S)
        </button>
        <span className="xl-hint">Functions: SUM, AVERAGE/AVG, MIN, MAX · Operators + − * / · Example =SUM(A1:A5)*2</span>
      </div>

      <div className="xl-formula">
        <div className="xl-namebox">{addr(sel.r, sel.c)}</div>
        <span className="xl-fx">fx</span>
        <input
          ref={inputRef}
          className="xl-input"
          value={editing ? buf : rawSel}
          onFocus={() => {
            if (!editing) beginEdit();
          }}
          onChange={(e) => {
            setBuf(e.target.value);
            setEditing(true);
          }}
          onKeyDown={onFormulaKey}
          spellCheck={false}
        />
      </div>

      <div className="xl-grid">
        <table className="xl-table">
          <thead>
            <tr>
              <th className="xl-corner" />
              {Array.from({ length: COLS }, (_, c) => (
                <th key={c} className={c === sel.c ? 'hl' : ''}>
                  {colName(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: ROWS }, (_, r) => (
              <tr key={r}>
                <th className={r === sel.r ? 'hl' : ''}>{r + 1}</th>
                {Array.from({ length: COLS }, (_, c) => {
                  const isSel = r === sel.r && c === sel.c;
                  const shown = isSel && editing ? buf : display[r][c];
                  const isErr = shown.startsWith('#');
                  return (
                    <td
                      key={c}
                      className={`${isSel ? 'sel' : ''}${isErr ? ' err' : ''}`}
                      onMouseDown={() => selectCell(r, c)}
                      onDoubleClick={() => beginEdit()}
                    >
                      {shown}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="xl-status">
        <span>Cell {addr(sel.r, sel.c)}</span>
        <span>
          {COLS} columns × {ROWS} rows
        </span>
        <span className="xl-status-right">{dirty ? 'Unsaved' : 'Saved'}</span>
      </div>
    </div>
  );
}
