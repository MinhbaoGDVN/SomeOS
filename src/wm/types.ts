export type AppId =
  | 'explorer'
  | 'notepad'
  | 'terminal'
  | 'recycle'
  | 'paint'
  | 'calc'
  | 'minesweeper'
  | 'settings'
  | 'music'
  | 'code'
  | 'word'
  | 'excel'
  | 'taskmgr'
  | 'browser';

export type SnapSide = 'left' | 'right' | null;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WindowState extends Rect {
  id: string;
  appId: AppId;
  title: string;
  zIndex: number;
  minimized: boolean;
  maximized: boolean;
  snapped: SnapSide;
  
  restore: Rect | null;
  data: Record<string, string>;
}

export interface WmState {
  windows: WindowState[];
  topZ: number;
  seq: number;
}
