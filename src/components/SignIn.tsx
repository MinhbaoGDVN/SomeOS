import { useState, type KeyboardEvent } from 'react';
import { useSession } from '../session/SessionContext';
import { ACCOUNTS, ACCOUNT_NAME, ROLE_LABEL, type Role } from '../session/types';
import { useClock, fmtTime } from './useClock';
import { Logo } from './Logo';
import { Icon } from './Icon';

/**
 * Màn hình khóa / đăng nhập kiểu SomeOS: chọn tài khoản rồi nhập mật khẩu
 * (nếu có) hoặc bấm Đăng nhập (nếu chưa đặt mật khẩu).
 */
export function SignIn({ onDone }: { onDone: () => void }) {
  const { signIn, hasPassword } = useSession();
  const now = useClock();
  const [sel, setSel] = useState<Role | null>(null);
  const [pwd, setPwd] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');

  const pick = (r: Role) => {
    setSel(r);
    setPwd('');
    setErr('');
    setShow(false);
  };

  const back = () => {
    setSel(null);
    setPwd('');
    setErr('');
  };

  const submit = (r: Role) => {
    const e = signIn(r, pwd);
    if (e) {
      setErr(e);
      setPwd('');
      return;
    }
    onDone();
  };

  return (
    <div className="si wallpaper">
      <div className="si-clock">
        <div className="si-time">{fmtTime(now)}</div>
        <div className="si-date">
          {now.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}
        </div>
      </div>

      <div className="si-card">
        <Logo size={44} />

        {sel === null ? (
          <>
            <div className="si-title">Chọn tài khoản để đăng nhập</div>
            <div className="si-list">
              {ACCOUNTS.map((r) => (
                <button key={r} className="si-acct" onClick={() => pick(r)}>
                  <span className="si-avatar">
                    <Logo size={26} />
                  </span>
                  <span className="si-acct-text">
                    <span className="si-name">{ACCOUNT_NAME[r]}</span>
                    <span className="si-state">{hasPassword(r) ? 'Đã đặt mật khẩu' : 'Chưa đặt mật khẩu'}</span>
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="si-avatar big">
              <Logo size={56} />
            </div>
            <div className="si-name big">{ACCOUNT_NAME[sel]}</div>
            <div className="si-state">{ROLE_LABEL[sel]}</div>

            {hasPassword(sel) ? (
              <>
                <div className="si-pwd">
                  <input
                    className="input"
                    type={show ? 'text' : 'password'}
                    autoFocus
                    placeholder="Mật khẩu"
                    value={pwd}
                    onChange={(e) => {
                      setPwd(e.target.value);
                      setErr('');
                    }}
                    onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
                      if (e.key === 'Enter') submit(sel);
                    }}
                  />
                  <button className="btn ghost" onClick={() => setShow((s) => !s)} aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>
                    {show ? 'Ẩn' : 'Hiện'}
                  </button>
                </div>
                {err && <div className="login-err">{err}</div>}
                <button className="btn primary si-go" onClick={() => submit(sel)}>
                  <Icon name="user" size={14} /> Đăng nhập
                </button>
              </>
            ) : (
              <>
                <p className="si-note">Tài khoản này chưa có mật khẩu.</p>
                <button className="btn primary si-go" autoFocus onClick={() => submit(sel)}>
                  Đăng nhập
                </button>
              </>
            )}

            <button className="si-back" onClick={back}>
              Chọn tài khoản khác
            </button>
          </>
        )}
      </div>
    </div>
  );
}
