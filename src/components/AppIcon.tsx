import type { AppId } from '../wm/types';
import { APP_META } from '../wm/appMeta';
import { Icon } from './Icon';

/** Icon app: ô gradient màu riêng với glyph trắng. */
export function AppIcon({ appId, size = 36 }: { appId: AppId; size?: number }) {
  const meta = APP_META[appId];
  return (
    <span className="app-tile" style={{ width: size, height: size, background: meta.color }}>
      <Icon name={meta.icon} size={Math.round(size * 0.56)} />
    </span>
  );
}
