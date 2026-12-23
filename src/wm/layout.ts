import type { Rect, WindowState } from './types';

export const TASKBAR_H = 60;
export const MIN_W = 260;
export const MIN_H = 180;

/** Vùng làm việc: toàn màn hình trừ taskbar. */
export function getArea(): Rect {
  return { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight - TASKBAR_H };
}

export function maximizePatch(area: Rect, cur: WindowState): Partial<WindowState> {
  return {
    maximized: true,
    snapped: null,
    restore: cur.restore ?? { x: cur.x, y: cur.y, w: cur.w, h: cur.h },
    x: 0,
    y: 0,
    w: area.w,
    h: area.h,
  };
}

export function restorePatch(cur: WindowState): Partial<WindowState> {
  const r = cur.restore ?? { x: cur.x, y: cur.y, w: cur.w, h: cur.h };
  return { maximized: false, snapped: null, restore: null, x: r.x, y: r.y, w: r.w, h: r.h };
}

export function snapPatch(side: 'left' | 'right', area: Rect, cur: WindowState): Partial<WindowState> {
  const half = Math.floor(area.w / 2);
  return {
    maximized: false,
    snapped: side,
    restore: cur.restore ?? { x: cur.x, y: cur.y, w: cur.w, h: cur.h },
    x: side === 'left' ? 0 : half,
    y: 0,
    w: half,
    h: area.h,
  };
}
