import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { setSoundEnabled } from '../audio/sound';

export const WALLPAPERS = [
  {
    id: 'aurora',
    name: 'Aurora',
    css: 'radial-gradient(circle at 20% 20%, #ff7eb3, transparent 50%), radial-gradient(circle at 80% 30%, #7afcff, transparent 45%), linear-gradient(160deg, #4b2b9e, #1d6fa3 60%, #0f2f4f)',
  },
  {
    id: 'sunset',
    name: 'Sunset',
    css: 'radial-gradient(circle at 75% 15%, #ffe066, transparent 40%), linear-gradient(170deg, #ff9a3c 0%, #ff5e7e 45%, #6b2fa8 100%)',
  },
  {
    id: 'ocean',
    name: 'Ocean',
    css: 'radial-gradient(circle at 70% 20%, #5ef2d0, transparent 45%), linear-gradient(160deg, #0a4d8c, #0f8ac4 55%, #0b2e5c)',
  },
  {
    id: 'candy',
    name: 'Candy',
    css: 'radial-gradient(circle at 30% 30%, #ffd1f5, transparent 50%), linear-gradient(135deg, #f7a8ff, #8ec5ff 50%, #b6ffd7)',
  },
  {
    id: 'forest',
    name: 'Forest',
    css: 'radial-gradient(circle at 80% 20%, #c6ff7a, transparent 45%), linear-gradient(160deg, #0d5b47, #1f8a5b 55%, #0a2f27)',
  },
];

export const ACCENTS = [
  { id: 'azure', name: 'Azure', color: '#3aa0ff' },
  { id: 'pink', name: 'Pink', color: '#ff4fa3' },
  { id: 'mint', name: 'Mint', color: '#34d399' },
  { id: 'amber', name: 'Amber', color: '#ffb020' },
  { id: 'violet', name: 'Violet', color: '#9b6bff' },
];

export interface Settings {
  wallpaper: string;
  accent: string;
  customAccent: string;
  sound: boolean;
}

const STORAGE_KEY = 'fakeos.settings.v1';
const DEFAULTS: Settings = { wallpaper: 'aurora', accent: 'azure', customAccent: '#3aa0ff', sound: true };

function load(): Settings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Settings>) };
  } catch {
    // Ignore corrupt data.
  }
  return DEFAULTS;
}

interface SettingsValue {
  settings: Settings;
  setWallpaper: (id: string) => void;
  setAccent: (id: string) => void;
  setCustomAccent: (color: string) => void;
  setSound: (on: boolean) => void;
  reset: () => void;
}

const SettingsCtx = createContext<SettingsValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(load);

  useEffect(() => {
    const wp = WALLPAPERS.find((w) => w.id === settings.wallpaper) ?? WALLPAPERS[0];
    const ac = settings.accent === 'custom' ? { color: settings.customAccent } : (ACCENTS.find((a) => a.id === settings.accent) ?? ACCENTS[0]);
    const root = document.documentElement.style;
    root.setProperty('--wallpaper', wp.css);
    root.setProperty('--accent', ac.color);
    setSoundEnabled(settings.sound);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignored when localStorage is full.
    }
  }, [settings]);

  const value = useMemo<SettingsValue>(
    () => ({
      settings,
      setWallpaper: (id) => setSettings((s) => ({ ...s, wallpaper: id })),
      setAccent: (id) => setSettings((s) => ({ ...s, accent: id })),
      setCustomAccent: (color) => setSettings((s) => ({ ...s, accent: 'custom', customAccent: color })),
      setSound: (on) => setSettings((s) => ({ ...s, sound: on })),
      reset: () => setSettings(DEFAULTS),
    }),
    [settings],
  );

  return <SettingsCtx.Provider value={value}>{children}</SettingsCtx.Provider>;
}

export function useSettings(): SettingsValue {
  const v = useContext(SettingsCtx);
  if (!v) throw new Error('useSettings must be used inside SettingsProvider');
  return v;
}
