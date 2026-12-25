import { useState } from 'react';
import { Icon } from './Icon';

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
