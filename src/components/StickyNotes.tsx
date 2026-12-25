import { useRef, type Dispatch, type PointerEvent, type SetStateAction } from 'react';
import { uid } from '../vfs/utils';

export type NoteColor = 'yellow' | 'pink' | 'blue' | 'green' | 'purple';

export interface Note {
  id: string;
  text: string;
  color: NoteColor;
  x: number;
  y: number;
  collapsed: boolean;
  pinned: boolean;
  hidden: boolean;
}

export const NOTE_COLORS: Record<NoteColor, string> = {
  yellow: '#fde68a',
  pink: '#fbcfe8',
  blue: '#bfdbfe',
  green: '#bbf7d0',
  purple: '#ddd6fe',
};
const ORDER: NoteColor[] = ['yellow', 'pink', 'blue', 'green', 'purple'];

export function newNote(i: number): Note {
  return {
    id: uid(),
    text: '',
    color: 'yellow',
    x: 300 + (i % 4) * 200,
    y: 40 + Math.floor(i / 4) * 190,
    collapsed: false,
    pinned: false,
    hidden: false,
  };
}

export function StickyNotes({
  notes,
  setNotes,
}: {
  notes: Note[];
  setNotes: Dispatch<SetStateAction<Note[]>>;
}) {
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const patch = (id: string, p: Partial<Note>) =>
    setNotes((ns) => ns.map((n) => (n.id === id ? { ...n, ...p } : n)));

  const onHeadDown = (n: Note, e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: n.id, dx: e.clientX - n.x, dy: e.clientY - n.y };
  };
  const onHeadMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    patch(d.id, { x: Math.max(0, e.clientX - d.dx), y: Math.max(0, e.clientY - d.dy) });
  };

  return (
    <>
      {notes
        .filter((n) => !n.hidden)
        .map((n) => (
          <div
            key={n.id}
            className={`sticky${n.pinned ? ' pinned' : ''}`}
            data-ctx="none"
            style={{ left: n.x, top: n.y, background: NOTE_COLORS[n.color], zIndex: n.pinned ? 6 : 2 }}
          >
            <div
              className="sticky-head"
              onPointerDown={(e) => onHeadDown(n, e)}
              onPointerMove={onHeadMove}
              onPointerUp={() => {
                drag.current = null;
              }}
            >
              <span className="sticky-title">Note</span>
              <div className="sticky-tools">
                <button title="Change color" onClick={() => patch(n.id, { color: ORDER[(ORDER.indexOf(n.color) + 1) % ORDER.length] })}>
                  Color
                </button>
                <button title={n.pinned ? 'Unpin' : 'Pin to top'} onClick={() => patch(n.id, { pinned: !n.pinned })}>
                  {n.pinned ? 'Unpin' : 'Ghim'}
                </button>
                <button title={n.collapsed ? 'Expand' : 'Collapse'} onClick={() => patch(n.id, { collapsed: !n.collapsed })}>
                  {n.collapsed ? '+' : '−'}
                </button>
                <button title="Hide notes" onClick={() => patch(n.id, { hidden: true })}>
                  Hide
                </button>
                <button title="Delete" onClick={() => setNotes((ns) => ns.filter((x) => x.id !== n.id))}>
                  ×
                </button>
              </div>
            </div>
            {!n.collapsed && (
              <textarea
                className="sticky-text"
                value={n.text}
                placeholder="Write something..."
                spellCheck={false}
                onChange={(e) => patch(n.id, { text: e.target.value })}
              />
            )}
          </div>
        ))}
    </>
  );
}
