import type { AppId } from './types';
import type { IconName } from '../components/Icon';

export interface AppMeta {
  title: string;
  /** Tên tiến trình hiển thị trong Task Manager. */
  exe: string;
  w: number;
  h: number;
  /** Chỉ cho phép một cửa sổ duy nhất; mở lại sẽ focus cửa sổ cũ. */
  singleton: boolean;
  icon: IconName;
  /** Gradient màu riêng của app dùng cho icon và live tile. */
  color: string;
}

export const APP_META: Record<AppId, AppMeta> = {
  explorer: { title: 'File Explorer', exe: 'explorer.exe', w: 860, h: 540, singleton: false, icon: 'folder', color: 'linear-gradient(135deg,#ffd166,#f59e0b)' },
  notepad: { title: 'Notepad', exe: 'notepad.exe', w: 620, h: 440, singleton: false, icon: 'notepad', color: 'linear-gradient(135deg,#7dd3fc,#2563eb)' },
  terminal: { title: 'SomeOS PowerShell', exe: 'powershell.exe', w: 700, h: 430, singleton: true, icon: 'terminal', color: 'linear-gradient(135deg,#475569,#0f172a)' },
  recycle: { title: 'Recycle Bin', exe: 'RecycleBin.exe', w: 640, h: 420, singleton: true, icon: 'bin', color: 'linear-gradient(135deg,#94a3b8,#475569)' },
  paint: { title: 'Paint', exe: 'mspaint.exe', w: 800, h: 580, singleton: false, icon: 'brush', color: 'linear-gradient(135deg,#f472b6,#a855f7)' },
  calc: { title: 'Calculator', exe: 'Calculator.exe', w: 340, h: 480, singleton: true, icon: 'calc', color: 'linear-gradient(135deg,#34d399,#059669)' },
  minesweeper: { title: 'Minesweeper', exe: 'winmine.exe', w: 380, h: 470, singleton: true, icon: 'mine', color: 'linear-gradient(135deg,#fb7185,#e11d48)' },
  settings: { title: 'Settings', exe: 'SystemSettings.exe', w: 640, h: 460, singleton: true, icon: 'settings', color: 'linear-gradient(135deg,#a3a3a3,#525252)' },
  music: { title: 'Music Player', exe: 'MusicPlayer.exe', w: 580, h: 400, singleton: true, icon: 'music', color: 'linear-gradient(135deg,#fb923c,#ea580c)' },
  code: { title: 'VS Code', exe: 'Code.exe', w: 980, h: 600, singleton: false, icon: 'code', color: 'linear-gradient(135deg,#0ea5e9,#1e3a8a)' },
  word: { title: 'Word', exe: 'WINWORD.exe', w: 820, h: 600, singleton: false, icon: 'doc', color: 'linear-gradient(135deg,#3b82f6,#1e40af)' },
  excel: { title: 'Excel', exe: 'EXCEL.exe', w: 900, h: 540, singleton: false, icon: 'sheet', color: 'linear-gradient(135deg,#22c55e,#15803d)' },
  taskmgr: { title: 'Task Manager', exe: 'Taskmgr.exe', w: 740, h: 500, singleton: true, icon: 'taskmgr', color: 'linear-gradient(135deg,#14b8a6,#0f766e)' },
  browser: { title: 'SomeWeb', exe: 'SomeWeb.exe', w: 920, h: 600, singleton: false, icon: 'globe', color: 'linear-gradient(135deg,#22d3ee,#2563eb)' },
};

export const APP_IDS = Object.keys(APP_META) as AppId[];
