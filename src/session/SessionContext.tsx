import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Icon } from '../components/Icon';
import { RANK, ROLE_SHORT, type Role } from './types';

const KEY = 'someos.session.v1';
/** Mật khẩu mặc định của tài khoản user, dễ nhớ cho môi trường giả lập. */
export const DEFAULT_PASSWORD = '1234';

type Passwords = Record<Role, string | null>;

interface SessState {
  /** Tài khoản đang đăng nhập. */
  role: Role;
  /** Mật khẩu của từng tài khoản; null nghĩa là chưa đặt. */
  passwords: Passwords;
}

/** undefined -> mặc định; null -> chưa đặt; chuỗi rỗng -> chưa đặt; chuỗi -> mật khẩu. */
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
      // Bản lưu cũ chỉ có mật khẩu của user.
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
  /** true: nâng quyền lâu dài. false: chỉ cho phép đúng thao tác này. */
  persist: boolean;
}

interface SessionValue {
  role: Role;
  hasPassword: (r: Role) => boolean;
  setRole: (r: Role) => void;
  /**
   * Chạy action nếu đủ quyền; nếu không, hiện UAC. Chỉ khi người dùng bấm "Có"
   * action mới chạy. Không bao giờ nâng quyền ngầm.
   */
  guard: (need: Role, action: () => void, reason?: string, persist?: boolean) => void;
  /** Kiểm tra mật khẩu của một tài khoản (chưa đặt mật khẩu thì luôn đúng). */
  verify: (r: Role, pwd: string) => boolean;
  /** Đăng nhập vào một tài khoản; trả về thông báo lỗi hoặc null. */
  signIn: (r: Role, pwd: string) => string | null;
  /**
   * Thiết lập / đổi mật khẩu của một tài khoản. Nếu đã có mật khẩu thì bắt buộc
   * oldPwd đúng và newPwd khác oldPwd. Trả về lỗi hoặc null.
   */
  setPassword: (r: Role, newPwd: string, confirm: string, oldPwd?: string) => string | null;
  /** Xóa mật khẩu của một tài khoản (cần mật khẩu hiện tại). */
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
      // Bỏ qua khi localStorage đầy.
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
    if (!verify(r, pwd)) return 'Mật khẩu không đúng. Vui lòng thử lại.';
    setSess((s) => ({ ...s, role: r }));
    return null;
  };

  const setPassword = (r: Role, newPwd: string, confirm: string, oldPwd = ''): string | null => {
    const cur = passwords[r];
    if (cur !== null && oldPwd !== cur) return 'Mật khẩu hiện tại không đúng.';
    if (newPwd.length < 4) return 'Mật khẩu mới phải có ít nhất 4 ký tự.';
    if (newPwd !== confirm) return 'Xác nhận mật khẩu không khớp.';
    if (cur !== null && newPwd === cur) return 'Mật khẩu mới phải khác mật khẩu cũ.';
    setSess((s) => ({ ...s, passwords: { ...s.passwords, [r]: newPwd } }));
    return null;
  };

  const removePassword = (r: Role, oldPwd: string): string | null => {
    const cur = passwords[r];
    if (cur === null) return 'Tài khoản này chưa có mật khẩu.';
    if (oldPwd !== cur) return 'Mật khẩu hiện tại không đúng.';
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
      <div className="modal uac" role="dialog" aria-label="Kiểm soát tài khoản người dùng" onPointerDown={(e) => e.stopPropagation()}>
        <div className="uac-head">
          <Icon name="shield" size={22} />
          <b>Kiểm soát tài khoản người dùng</b>
        </div>
        <p>Bạn có muốn cho phép ứng dụng sau thay đổi thiết bị này?</p>
        <div className="uac-pub">
          <div>
            <span>Chương trình</span>
            <b>{reason || 'Tác vụ hệ thống'}</b>
          </div>
          <div>
            <span>Nơi xuất bản</span>
            <b>SomeOS (đã xác minh)</b>
          </div>
          <div>
            <span>Quyền yêu cầu</span>
            <b>{ROLE_SHORT[need]}</b>
          </div>
          <div>
            <span>Phạm vi</span>
            <b>{persist ? 'Tài khoản (đến khi hạ quyền)' : 'Chỉ thao tác này'}</b>
          </div>
        </div>
        {need === 'SYSTEM' && (
          <div className="uac-warn">
            Chế độ SYSTEM có thể thay đổi các tệp trong System32. Tệp cốt lõi tuyệt đối không được xóa hay sửa.
          </div>
        )}
        <div className="modal-actions">
          <button className="btn" onClick={onNo}>
            Không
          </button>
          <button className="btn primary" onClick={onYes} autoFocus>
            Có
          </button>
        </div>
      </div>
    </div>
  );
}

export function useSession(): SessionValue {
  const v = useContext(SessionCtx);
  if (!v) throw new Error('useSession phải được dùng bên trong SessionProvider');
  return v;
}
