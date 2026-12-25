import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useVfs } from '../vfs/VfsProvider';
import { uid, uniqueName } from '../vfs/utils';
import { PICS_ID } from '../vfs/initialFs';
import { Icon } from '../components/Icon';
import { sfx } from '../audio/sound';

const COLORS = ['#111827', '#ef4444', '#f97316', '#facc15', '#22c55e', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899', '#ffffff'];
const SIZES = [2, 5, 10, 18];
const W = 720;
const H = 400;

export function Paint({ fileId }: { fileId?: string }) {
  const { tree, dispatch } = useVfs();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef<{ x: number; y: number } | null>(null);
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(SIZES[1]);
  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [savedId, setSavedId] = useState<string | undefined>(fileId);
  const [status, setStatus] = useState('');

  // Load the saved image (if opened from a .png file) once on mount.
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    const src = fileId ? tree[fileId]?.content : undefined;
    if (src?.startsWith('data:image')) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, W, H);
      img.src = src;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pos = (e: PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current!;
    const rect = c.getBoundingClientRect();
    return { x: (e.clientX - rect.left) * (c.width / rect.width), y: (e.clientY - rect.top) * (c.height / rect.height) };
  };

  const strokeTo = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.strokeStyle = tool === 'eraser' ? '#ffffff' : color;
    ctx.lineWidth = tool === 'eraser' ? size * 2 : size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  };

  const onDown = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = pos(e);
    drawing.current = p;
    strokeTo(p, p);
  };

  const onMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const p = pos(e);
    strokeTo(drawing.current, p);
    drawing.current = p;
  };

  const onUp = () => {
    drawing.current = null;
  };

  const clear = () => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    setStatus('Canvas cleared');
  };

  const save = () => {
    const c = canvasRef.current;
    if (!c) return;
    const dataUrl = c.toDataURL('image/png');
    if (savedId && tree[savedId]) {
      dispatch({ type: 'update', id: savedId, content: dataUrl });
      setStatus('Updated the file in Pictures');
    } else {
      const id = uid();
      const name = uniqueName(tree, PICS_ID, 'Tranh', '.png').replace(/\.png$/, `_${new Date().toISOString().slice(11, 19).replace(/:/g, '')}.png`);
      dispatch({ type: 'create', node: { id, name, type: 'file', parentId: PICS_ID, content: dataUrl } });
      setSavedId(id);
      setStatus(`Saved ${name} to Pictures`);
    }
    sfx.notify();
  };

  return (
    <div className="paint">
      <div className="pt-bar">
        <button className={`pt-tool${tool === 'pen' ? ' on' : ''}`} onClick={() => setTool('pen')} title="Pen">
          <Icon name="pen" size={16} />
        </button>
        <button className={`pt-tool${tool === 'eraser' ? ' on' : ''}`} onClick={() => setTool('eraser')} title="Eraser">
          <Icon name="eraser" size={16} />
        </button>
        <span className="sep" />
        {COLORS.map((c) => (
          <button
            key={c}
            className={`pt-swatch${color === c && tool === 'pen' ? ' on' : ''}`}
            style={{ background: c }}
            onClick={() => {
              setColor(c);
              setTool('pen');
            }}
            aria-label={`Color ${c}`}
          />
        ))}
        <span className="sep" />
        {SIZES.map((s) => (
          <button key={s} className={`pt-size${size === s ? ' on' : ''}`} onClick={() => setSize(s)} title={`Size ${s}px`}>
            <span style={{ width: s + 2, height: s + 2 }} />
          </button>
        ))}
        <span className="sep" />
        <button className="btn ghost" onClick={clear}>
          <Icon name="close" size={14} /> Delete
        </button>
        <button className="btn primary" onClick={save}>
          <Icon name="check" size={14} /> Save
        </button>
        <span className="pt-status">{status}</span>
      </div>
      <div className="pt-wrap">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="pt-canvas"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerLeave={onUp}
        />
      </div>
    </div>
  );
}
