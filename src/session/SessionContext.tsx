import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Icon } from '../components/Icon';
import { RANK, ROLE_SHORT, type Role } from './types';

const KEY = 'someos.session.v1';

export const DEFAULT_PASSWORD = '1234';

type Passwords = Record<Role, string | null>;

interface SessState {
  
  role: Role;
  
  passwords: Passwords;
}


function norm(v: unknown, fallback: string | null): string | null {
  if (v === undefined) return fallback;
  if (v === null) return null;
  if (typeof v === 'string') return v.length > 0 ? v : null;
  return fallback;
}

function load(): SessState {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as {
      role?: Role;
      passwords?: Partial<Passwords>;
      password?: string | null;
    } | null;
    const role: Role = raw?.role === 'admin' || raw?.role === 'SYSTEM' ? raw.role : 'user';
    let passwords: Passwords = { user: DEFAULT_PASSWORD, admin: null, SYSTEM: null };
    if (raw?.passwords && typeof raw.passwords === 'object') {
      passwords = {
        user: norm(raw.passwords.user, DEFAULT_PASSWORD),
        admin: norm(raw.passwords.admin, null),
        SYSTEM: norm(raw.passwords.SYSTEM, null),
      };
    } else if (raw && 'password' in raw) {
      // The old save only had the user password.
      passwords.user = norm(raw.password, DEFAULT_PASSWORD);
    }
    return { role, passwords };
  } catch {
    return { role: 'user', passwords: { user: DEFAULT_PASSWORD, admin: null, SYSTEM: null } };
  }
}

interface Uac {
  need: Role;
  reason: string;
  action: () => void;
  
  persist: boolean;
}

interface SessionValue {
  role: Role;
  hasPassword: (r: Role) => boolean;
  setRole: (r: Role) => void;
  
  guard: (need: Role, action: () => void, reason?: string, persist?: boolean) => void;
  
  verify: (r: Role, pwd: string) => boolean;
  
  signIn: (r: Role, pwd: string) => string | null;
  
  setPassword: (r: Role, newPwd: string, confirm: string, oldPwd?: string) => string | null;
  
  removePassword: (r: Role, oldPwd: string) => string | null;
}

const SessionCtx = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [sess, setSess] = useState<SessState>(load);
  const [uac, setUac] = useState<Uac | null>(null);
  const { role, passwords } = sess;

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(sess));
    } catch {
      // Ignored when localStorage is full.
    }
  }, [sess]);

  const hasPassword = (r: Role) => passwords[r] !== null;

  const setRole = (r: Role) => setSess((s) => ({ ...s, role: r }));

  const guard = (need: Role, action: () => void, reason = '', persist = false) => {
    if (RANK[role] >= RANK[need]) {
      action();
      return;
    }
    setUac({ need, action, reason, persist });
  };

  const verify = (r: Role, pwd: string) => {
    const p = passwords[r];
    return p === null || pwd === p;
  };

  const signIn = (r: Role, pwd: string): string | null => {
    if (!verify(r, pwd)) return 'Incorrect password. Please try again.';
    setSess((s) => ({ ...s, role: r }));
    return null;
  };

  const setPassword = (r: Role, newPwd: string, confirm: string, oldPwd = ''): string | null => {
    const cur = passwords[r];
    if (cur !== null && oldPwd !== cur) return 'Current password is incorrect.';
    if (newPwd.length < 4) return 'New password must be at least 4 characters.';
    if (newPwd !== confirm) return 'Password confirmation does not match.';
    if (cur !== null && newPwd === cur) return 'New password must differ from the old one.';
    setSess((s) => ({ ...s, passwords: { ...s.passwords, [r]: newPwd } }));
    return null;
  };

  const removePassword = (r: Role, oldPwd: string): string | null => {
    const cur = passwords[r];
    if (cur === null) return 'This account has no password.';
    if (oldPwd !== cur) return 'Current password is incorrect.';
    setSess((s) => ({ ...s, passwords: { ...s.passwords, [r]: null } }));
    return null;
  };

  const approve = () => {
    if (!uac) return;
    const { need, action, persist } = uac;
    setUac(null);
    if (persist) setRole(need);
    action();
  };

  return (
    <SessionCtx.Provider
      value={{ role, hasPassword, setRole, guard, verify, signIn, setPassword, removePassword }}
    >
      {children}
      {uac && (
        <UacDialog need={uac.need} reason={uac.reason} persist={uac.persist} onYes={approve} onNo={() => setUac(null)} />
      )}
    </SessionCtx.Provider>
  );
}

function UacDialog({
  need,
  reason,
  persist,
  onYes,
  onNo,
}: {
  need: Role;
  reason: string;
  persist: boolean;
  onYes: () => void;
  onNo: () => void;
}) {
  return (
    <div className="modal-backdrop" onPointerDown={onNo}>
      <div className="modal uac" role="dialog" aria-label="User Account Control" onPointerDown={(e) => e.stopPropagation()}>
        <div className="uac-head">
          <Icon name="shield" size={22} />
          <b>User Account Control</b>
        </div>
        <p>Do you want to allow this app to make changes to this device?</p>
        <div className="uac-pub">
          <div>
            <span>Program</span>
            <b>{reason || 'System task'}</b>
          </div>
          <div>
            <span>Publisher</span>
            <b>SomeOS (verified)</b>
          </div>
          <div>
            <span>Requested role</span>
            <b>{ROLE_SHORT[need]}</b>
          </div>
          <div>
            <span>Scope</span>
            <b>{persist ? 'Account (until downgraded)' : 'This action only'}</b>
          </div>
        </div>
        {need === 'SYSTEM' && (
          <div className="uac-warn">
            SYSTEM mode can change files in System32. Core files must never be deleted or modified.
          </div>
        )}
        <div className="modal-actions">
          <button className="btn" onClick={onNo}>
            No
          </button>
          <button className="btn primary" onClick={onYes} autoFocus>
            Yes
          </button>
        </div>
      </div>
    </div>
  );
}

export function useSession(): SessionValue {
  const v = useContext(SessionCtx);
  if (!v) throw new Error('useSession must be used inside SessionProvider');
  return v;
}
