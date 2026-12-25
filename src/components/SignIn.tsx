import { useState, type KeyboardEvent } from 'react';
import { useSession } from '../session/SessionContext';
import { ACCOUNTS, ACCOUNT_NAME, ROLE_LABEL, type Role } from '../session/types';
import { useClock, fmtTime } from './useClock';
import { Logo } from './Logo';
import { Icon } from './Icon';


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
            <div className="si-title">Choose an account to sign in</div>
            <div className="si-list">
              {ACCOUNTS.map((r) => (
                <button key={r} className="si-acct" onClick={() => pick(r)}>
                  <span className="si-avatar">
                    <Logo size={26} />
                  </span>
                  <span className="si-acct-text">
                    <span className="si-name">{ACCOUNT_NAME[r]}</span>
                    <span className="si-state">{hasPassword(r) ? 'Password set' : 'No password set'}</span>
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
                    placeholder="Password"
                    value={pwd}
                    onChange={(e) => {
                      setPwd(e.target.value);
                      setErr('');
                    }}
                    onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
                      if (e.key === 'Enter') submit(sel);
                    }}
                  />
                  <button className="btn ghost" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
                    {show ? 'Hide' : 'Show'}
                  </button>
                </div>
                {err && <div className="login-err">{err}</div>}
                <button className="btn primary si-go" onClick={() => submit(sel)}>
                  <Icon name="user" size={14} /> Sign in
                </button>
              </>
            ) : (
              <>
                <p className="si-note">This account has no password.</p>
                <button className="btn primary si-go" autoFocus onClick={() => submit(sel)}>
                  Sign in
                </button>
              </>
            )}

            <button className="si-back" onClick={back}>
              Choose another account
            </button>
          </>
        )}
      </div>
    </div>
  );
}
