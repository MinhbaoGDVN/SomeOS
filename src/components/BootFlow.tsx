import { useEffect, useState } from 'react';
import { Logo } from './Logo';
import { fmtTime, useClock } from './useClock';
import { SignIn } from './SignIn';

type Stage = 'boot' | 'lock' | 'login';

/** Boot Screen -> Lock Screen -> màn hình đăng nhập (chọn tài khoản). */
export function BootFlow({ initial, onDone }: { initial: 'boot' | 'lock'; onDone: () => void }) {
  const [stage, setStage] = useState<Stage>(initial);
  const now = useClock();

  useEffect(() => {
    if (stage === 'login') return;
    const advance = () => setStage((s) => (s === 'boot' ? 'lock' : 'login'));
    const timer = stage === 'boot' ? window.setTimeout(advance, 2400) : undefined;
    window.addEventListener('keydown', advance);
    window.addEventListener('pointerdown', advance);
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      window.removeEventListener('keydown', advance);
      window.removeEventListener('pointerdown', advance);
    };
  }, [stage]);

  if (stage === 'login') return <SignIn onDone={onDone} />;

  if (stage === 'lock') {
    return (
      <div className="lock wallpaper">
        <div className="lock-time">{fmtTime(now)}</div>
        <div className="lock-date">{now.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit' })}</div>
        <div className="lock-hint">
          <Logo size={28} />
          <span>Nhấn phím bất kỳ hoặc click để đăng nhập</span>
        </div>
      </div>
    );
  }

  return (
    <div className="boot">
      <Logo size={96} className="boot-logo-mark" />
      <div className="boot-text">SomeOS</div>
      <div className="dots">
        <span />
        <span />
        <span />
      </div>
      <div className="boot-hint">Nhấn phím bất kỳ hoặc click để bỏ qua</div>
    </div>
  );
}
