import { useRef, type PointerEvent, type ReactNode } from 'react';
import { useWM } from './WindowManager';
import { getArea, maximizePatch, MIN_H, MIN_W, restorePatch, snapPatch } from './layout';
import { APP_META } from './appMeta';
import type { WindowState } from './types';
import { Icon } from '../components/Icon';

interface DragState {
  px: number;
  py: number;
  ox: number;
  oy: number;
  moved: boolean;
  raf: number;
  next: { x: number; y: number } | null;
}

interface ResizeState {
  edge: string;
  px: number;
  py: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

const EDGES = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];

export function WindowFrame({
  win,
  focused,
  children,
}: {
  win: WindowState;
  focused: boolean;
  children: ReactNode;
}) {
  const { focus, update, close } = useWM();
  const drag = useRef<DragState | null>(null);
  const rz = useRef<ResizeState | null>(null);
  const area = getArea();
  const rect = win.maximized
    ? { x: 0, y: 0, w: area.w, h: area.h }
    : { x: win.x, y: win.y, w: win.w, h: win.h };
  const meta = APP_META[win.appId];
  const canResize = !win.maximized && !win.snapped;

  const bringFront = () => {
    if (!focused) focus(win.id);
  };
  const minimize = () => update(win.id, { minimized: true });
  const toggleMax = () =>
    update(win.id, win.maximized ? restorePatch(win) : maximizePatch(getArea(), win));

  /* ---------- Kéo di chuyển ---------- */
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    bringFront();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, ox: rect.x, oy: rect.y, moved: false, raf: 0, next: null };
  };

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;

    if (!d.moved) {
      if (Math.hypot(e.clientX - d.px, e.clientY - d.py) < 4) return;
      d.moved = true;
      // Kéo cửa sổ đang phóng to/snap: khôi phục kích thước cũ, giữ tỉ lệ con trỏ.
      if (win.maximized || win.snapped) {
        const r = win.restore ?? { x: win.x, y: win.y, w: win.w, h: win.h };
        const ratio = (d.px - rect.x) / rect.w;
        const startX = d.px - r.w * ratio;
        const startY = Math.max(0, e.clientY - 16);
        update(win.id, {
          maximized: false,
          snapped: null,
          restore: null,
          x: startX,
          y: startY,
          w: r.w,
          h: r.h,
        });
        d.ox = startX;
        d.oy = startY;
        d.px = e.clientX;
        d.py = e.clientY;
      }
    }

    const nx = d.ox + (e.clientX - d.px);
    const ny = Math.min(Math.max(0, d.oy + (e.clientY - d.py)), area.h - 40);
    d.next = { x: nx, y: ny };

    // Gộp cập nhật vị trí theo khung hình để kéo mượt.
    if (!d.raf) {
      d.raf = requestAnimationFrame(() => {
        const cur = drag.current;
        if (!cur) return;
        cur.raf = 0;
        if (cur.next) update(win.id, { x: cur.next.x, y: cur.next.y });
      });
    }
  };

  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.raf) cancelAnimationFrame(d.raf);
    if (!d.moved) return;

    const a = getArea();
    const cur: WindowState = { ...win, x: d.next?.x ?? win.x, y: d.next?.y ?? win.y };
    if (e.clientY <= 2) update(win.id, maximizePatch(a, cur));
    else if (e.clientX <= 2) update(win.id, snapPatch('left', a, cur));
    else if (e.clientX >= window.innerWidth - 2) update(win.id, snapPatch('right', a, cur));
    else if (d.next) update(win.id, { x: d.next.x, y: d.next.y });
  };

  /* ---------- Đổi kích thước bằng cạnh/góc ---------- */
  const onRzDown = (edge: string) => (e: PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    bringFront();
    e.currentTarget.setPointerCapture(e.pointerId);
    rz.current = { edge, px: e.clientX, py: e.clientY, x: win.x, y: win.y, w: win.w, h: win.h };
  };

  const onRzMove = (e: PointerEvent<HTMLDivElement>) => {
    const r = rz.current;
    if (!r) return;
    const dx = e.clientX - r.px;
    const dy = e.clientY - r.py;
    let x = r.x;
    let y = r.y;
    let w = r.w;
    let h = r.h;
    if (r.edge.includes('e')) w = Math.max(MIN_W, r.w + dx);
    if (r.edge.includes('s')) h = Math.max(MIN_H, r.h + dy);
    if (r.edge.includes('w')) {
      w = Math.max(MIN_W, r.w - dx);
      x = r.x + (r.w - w);
    }
    if (r.edge.includes('n')) {
      h = Math.max(MIN_H, r.h - dy);
      y = r.y + (r.h - h);
    }
    update(win.id, { x, y, w, h });
  };

  const onRzUp = () => {
    rz.current = null;
  };

  return (
    <div
      className={`win${focused ? ' focused' : ''}${win.minimized ? ' hidden' : ''}`}
      data-ctx="none"
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h, zIndex: win.zIndex }}
      onPointerDown={bringFront}
      role="dialog"
      aria-label={win.title}
    >
      <div
        className="win-titlebar"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onDoubleClick={toggleMax}
      >
        <div className="win-title">
          <span className="win-dot" style={{ background: meta.color }} />
          <span>{win.title}</span>
        </div>
        <div className="win-controls">
          <button className="win-btn" onClick={minimize} aria-label="Thu nhỏ">
            <Icon name="minimize" size={12} />
          </button>
          <button className="win-btn" onClick={toggleMax} aria-label={win.maximized ? 'Khôi phục' : 'Phóng to'}>
            <Icon name={win.maximized ? 'restore' : 'maximize'} size={12} />
          </button>
          <button className="win-btn close" onClick={() => close(win.id)} aria-label="Đóng">
            <Icon name="close" size={12} />
          </button>
        </div>
      </div>
      <div className="win-body">{children}</div>

      {canResize &&
        EDGES.map((edge) => (
          <div
            key={edge}
            className={`rz rz-${edge}`}
            onPointerDown={onRzDown(edge)}
            onPointerMove={onRzMove}
            onPointerUp={onRzUp}
          />
        ))}
    </div>
  );
}
