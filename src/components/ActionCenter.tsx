import { useState } from 'react';
import { Icon } from './Icon';

const TOGGLES = [
  { key: 'wifi', label: 'Wi-Fi' },
  { key: 'bt', label: 'Bluetooth' },
  { key: 'night', label: 'Ban đêm' },
  { key: 'plane', label: 'Máy bay' },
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
      <div className="ac-head">Trung tâm thông báo</div>

      <div className="ac-notes">
        <div className="note">
          <b>Chào mừng</b>
          <span>Mở Settings để đổi hình nền và màu nhấn.</span>
        </div>
        <div className="note">
          <b>Mẹo</b>
          <span>Kéo cạnh hoặc góc cửa sổ để đổi kích thước.</span>
        </div>
      </div>

      <div className="ac-quick">
        <button className={`q-tog${sound ? ' on' : ''}`} onClick={() => onSound(!sound)}>
          <Icon name={sound ? 'volume' : 'mute'} size={16} />
          Âm thanh UI: {sound ? 'Bật' : 'Tắt'}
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
          aria-label="Độ sáng"
        />
      </div>
    </div>
  );
}
