import { useState } from 'react';
import { Icon } from './Icon';
import { ACCENTS, WALLPAPERS, useSettings } from '../settings/SettingsContext';

const TOGGLES = [
  { key: 'wifi', label: 'Wi-Fi' },
  { key: 'bt', label: 'Bluetooth' },
  { key: 'night', label: 'Night light' },
  { key: 'plane', label: 'Airplane mode' },
];

export function ActionCenter({
  brightness,
  onBrightness,
  sound,
  onSound,
}: {
  brightness: number;
  onBrightness: (v: number) => void;
  sound: boolean;
  onSound: (on: boolean) => void;
}) {
  const [on, setOn] = useState<Record<string, boolean>>({ wifi: true });
  const { settings, setWallpaper, setAccent } = useSettings();

  return (
    <div className="ac" data-overlay>
      <div className="ac-head">Action Center</div>

      <div className="ac-notes">
        <div className="note">
          <b>Welcome</b>
          <span>Open Settings to change the wallpaper and accent color.</span>
        </div>
        <div className="note">
          <b>Tip</b>
          <span>Drag a window edge or corner to resize.</span>
        </div>
      </div>

      <div className="ac-look">
        <div className="ac-label">Accent</div>
        <div className="ac-swatches">
          {ACCENTS.map((a) => (
            <button
              key={a.id}
              className={`ac-sw${settings.accent === a.id ? ' on' : ''}`}
              style={{ background: a.color }}
              onClick={() => setAccent(a.id)}
              aria-label={a.name}
              title={a.name}
            />
          ))}
        </div>
        <div className="ac-label">Wallpaper</div>
        <div className="ac-swatches">
          {WALLPAPERS.map((w) => (
            <button
              key={w.id}
              className={`ac-wp${settings.wallpaper === w.id ? ' on' : ''}`}
              style={{ background: w.css }}
              onClick={() => setWallpaper(w.id)}
              aria-label={w.name}
              title={w.name}
            />
          ))}
        </div>
      </div>

      <div className="ac-quick">
        <button className={`q-tog${sound ? ' on' : ''}`} onClick={() => onSound(!sound)}>
          <Icon name={sound ? 'volume' : 'mute'} size={16} />
          Sound UI: {sound ? 'On' : 'Off'}
        </button>
        {TOGGLES.map((t) => (
          <button
            key={t.key}
            className={`q-tog${on[t.key] ? ' on' : ''}`}
            onClick={() => setOn((s) => ({ ...s, [t.key]: !s[t.key] }))}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="ac-slider">
        <Icon name="sun" size={16} />
        <input
          type="range"
          min={30}
          max={100}
          value={brightness}
          onChange={(e) => onBrightness(Number(e.target.value))}
          aria-label="Brightness"
        />
      </div>
    </div>
  );
}
