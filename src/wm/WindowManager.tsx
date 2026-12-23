import { createContext, useContext, useMemo, useReducer, type ReactNode } from 'react';
import type { AppId, Rect, WindowState, WmState } from './types';
import { APP_META } from './appMeta';
import { getArea } from './layout';

/** App mở theo tệp: cùng tệp thì focus cửa sổ cũ. */
const FILE_APPS: AppId[] = ['notepad', 'paint', 'word', 'excel', 'code'];

type WmAction =
  | { type: 'open'; appId: AppId; title: string; data: Record<string, string>; area: Rect }
  | { type: 'focus'; id: string }
  | { type: 'update'; id: string; patch: Partial<WindowState> }
  | { type: 'close'; id: string }
  | { type: 'closeAll' };

export function wmReducer(state: WmState, a: WmAction): WmState {
  switch (a.type) {
    case 'open': {
      const meta = APP_META[a.appId];
      // Notepad/Paint mở theo tệp: cùng tệp thì focus cửa sổ cũ; app khác theo singleton.
      const byFile = FILE_APPS.includes(a.appId) && a.data.fileId !== undefined;
      const existing = state.windows.find(
        (w) => w.appId === a.appId && (byFile ? w.data.fileId === a.data.fileId : meta.singleton),
      );
      if (existing) {
        const z = state.topZ + 1;
        return {
          ...state,
          topZ: z,
          windows: state.windows.map((w) =>
            w.id === existing.id ? { ...w, zIndex: z, minimized: false } : w,
          ),
        };
      }
      const seq = state.seq + 1;
      const offset = (seq % 5) * 26;
      const x = Math.max(0, Math.round((a.area.w - meta.w) / 2) - 52 + offset);
      const y = Math.max(0, Math.round((a.area.h - meta.h) / 2) - 40 + offset);
      const z = state.topZ + 1;
      const win: WindowState = {
        id: `win-${seq}`,
        appId: a.appId,
        title: a.title,
        x,
        y,
        w: meta.w,
        h: meta.h,
        zIndex: z,
        minimized: false,
        maximized: false,
        snapped: null,
        restore: null,
        data: a.data,
      };
      return { ...state, seq, topZ: z, windows: [...state.windows, win] };
    }
    case 'focus': {
      const z = state.topZ + 1;
      return {
        ...state,
        topZ: z,
        windows: state.windows.map((w) => (w.id === a.id ? { ...w, zIndex: z, minimized: false } : w)),
      };
    }
    case 'update':
      return {
        ...state,
        windows: state.windows.map((w) => (w.id === a.id ? { ...w, ...a.patch } : w)),
      };
    case 'close':
      return { ...state, windows: state.windows.filter((w) => w.id !== a.id) };
    case 'closeAll':
      return { ...state, windows: [] };
  }
}

interface WmValue {
  windows: WindowState[];
  focusedId: string | null;
  open: (appId: AppId, opts?: { data?: Record<string, string>; title?: string }) => void;
  focus: (id: string) => void;
  update: (id: string, patch: Partial<WindowState>) => void;
  close: (id: string) => void;
  closeAll: () => void;
}

const WmCtx = createContext<WmValue | null>(null);

export function WindowManagerProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(wmReducer, { windows: [], topZ: 10, seq: 0 });

  const focusedId = useMemo(() => {
    let best: WindowState | null = null;
    for (const w of state.windows) {
      if (!w.minimized && (!best || w.zIndex > best.zIndex)) best = w;
    }
    return best ? best.id : null;
  }, [state.windows]);

  const value = useMemo<WmValue>(
    () => ({
      windows: state.windows,
      focusedId,
      open: (appId, opts = {}) =>
        dispatch({
          type: 'open',
          appId,
          title: opts.title ?? APP_META[appId].title,
          data: opts.data ?? {},
          area: getArea(),
        }),
      focus: (id) => dispatch({ type: 'focus', id }),
      update: (id, patch) => dispatch({ type: 'update', id, patch }),
      close: (id) => dispatch({ type: 'close', id }),
      closeAll: () => dispatch({ type: 'closeAll' }),
    }),
    [state.windows, focusedId],
  );

  return <WmCtx.Provider value={value}>{children}</WmCtx.Provider>;
}

export function useWM(): WmValue {
  const v = useContext(WmCtx);
  if (!v) throw new Error('useWM phải được dùng bên trong WindowManagerProvider');
  return v;
}
