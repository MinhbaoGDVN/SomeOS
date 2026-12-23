import { useState } from 'react';
import { useShell } from '../shell/ShellContext';
import { ACCENTS, WALLPAPERS, useSettings } from '../settings/SettingsContext';
import { Icon } from '../components/Icon';
import { Logo } from '../components/Logo';
import { useSession } from '../session/SessionContext';
import { ACCOUNTS, ACCOUNT_NAME, RANK, ROLE_SHORT, type Role } from '../session/types';

type Page = 'personal' | 'security';

export function SettingsApp() {
  const [page, setPage] = useState<Page>('personal');
  return (
    <div className="st-wrap">
      <nav className="st-nav">
        <button className={`st-nav-item${page === 'personal' ? ' on' : ''}`} onClick={() => setPage('personal')}>
          Cá nhân hóa
        </button>
        <button className={`st-nav-item${page === 'security' ? ' on' : ''}`} onClick={() => setPage('security')}>
          Security
        </button>
      </nav>
      <div className="st">{page === 'personal' ? <Personal /> : <Security />}</div>
    </div>
  );
}

function Personal() {
  const { settings, setWallpaper, setAccent, setSound } = useSettings();
  const { resetAll } = useShell();
  const wp = WALLPAPERS.find((w) => w.id === settings.wallpaper) ?? WALLPAPERS[0];

  return (
    <>
      <div className="st-preview" style={{ background: wp.css }} />

      <section className="st-section">
        <h3>Hình nền</h3>
        <div className="st-row">
          {WALLPAPERS.map((w) => (
            <button
              key={w.id}
              className={`st-wp${settings.wallpaper === w.id ? ' on' : ''}`}
              style={{ background: w.css }}
              onClick={() => setWallpaper(w.id)}
              title={w.name}
            >
              <span>{w.name}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="st-section">
        <h3>Màu nhấn</h3>
        <div className="st-row">
          {ACCENTS.map((a) => (
            <button
              key={a.id}
              className={`st-accent${settings.accent === a.id ? ' on' : ''}`}
              style={{ background: a.color }}
              onClick={() => setAccent(a.id)}
              title={a.name}
              aria-label={a.name}
            />
          ))}
        </div>
      </section>

      <section className="st-section">
        <h3>Âm thanh</h3>
        <button className={`q-tog${settings.sound ? ' on' : ''} st-toggle`} onClick={() => setSound(!settings.sound)}>
          <Icon name={settings.sound ? 'volume' : 'mute'} size={16} />
          Âm thanh giao diện: {settings.sound ? 'Bật' : 'Tắt'}
        </button>
      </section>

      <section className="st-section">
        <h3>Giới thiệu</h3>
        <div className="about">
          <Logo size={56} />
          <div>
            <div className="about-name">SomeOS</div>
            <div className="about-ver">Phiên bản 1.0 · Sandbox edition</div>
            <div className="about-ver">Hệ điều hành mô phỏng chạy hoàn toàn trong trình duyệt.</div>
          </div>
        </div>
        <div className="st-info">
          <span>Hệ điều hành</span>
          <b>SomeOS 1.0 (Build 2026.12)</b>
          <span>Bộ xử lý</span>
          <b>Virtual Core x{navigator.hardwareConcurrency || 4}</b>
          <span>Bộ nhớ</span>
          <b>16 GB (giả lập)</b>
          <span>Độ phân giải</span>
          <b>
            {window.innerWidth} × {window.innerHeight}
          </b>
        </div>
      </section>

      <section className="st-section">
        <h3>Dữ liệu</h3>
        <button className="btn danger" onClick={resetAll}>
          <Icon name="reset" size={14} /> Đặt lại toàn bộ dữ liệu
        </button>
      </section>
    </>
  );
}

function Security() {
  const { role, hasPassword, setPassword, removePassword } = useSession();
  const [acct, setAcct] = useState<Role>('user');
  const [oldP, setOldP] = useState('');
  const [newP, setNewP] = useState('');
  const [conf, setConf] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const has = hasPassword(acct);
  // Chỉ tài khoản đủ quyền mới được đổi mật khẩu của tài khoản đó.
  const editable = RANK[role] >= RANK[acct];

  const clearFields = () => {
    setOldP('');
    setNewP('');
    setConf('');
  };

  const submitSet = () => {
    const err = setPassword(acct, newP, conf, has ? oldP : '');
    if (err) {
      setMsg({ ok: false, text: err });
      return;
    }
    setMsg({ ok: true, text: has ? 'Đã đổi mật khẩu.' : 'Đã thiết lập mật khẩu.' });
    clearFields();
  };

  const submitRemove = () => {
    const err = removePassword(acct, oldP);
    if (err) {
      setMsg({ ok: false, text: err });
      return;
    }
    setMsg({ ok: true, text: 'Đã xóa mật khẩu của tài khoản này.' });
    clearFields();
  };

  return (
    <section className="st-section">
      <h3>Mật khẩu tài khoản</h3>
      <div className="st-row">
        {ACCOUNTS.map((t) => (
          <button
            key={t}
            className={`btn${acct === t ? ' primary' : ''}`}
            onClick={() => {
              setAcct(t);
              setMsg(null);
              clearFields();
            }}
          >
            {ROLE_SHORT[t]}
          </button>
        ))}
      </div>
      <div className="sec-card">
        <div>
          {ACCOUNT_NAME[acct]}: <b className={has ? 'sec-set' : 'sec-unset'}>{has ? 'Đã đặt mật khẩu' : 'Chưa đặt mật khẩu'}</b>
        </div>
      </div>

      {!editable ? (
        <div className="sec-err">Cần quyền {ROLE_SHORT[acct]} để thay đổi mật khẩu tài khoản này.</div>
      ) : (
        <div className="sec-form">
          {has && (
            <input className="input" type="password" placeholder="Mật khẩu hiện tại" value={oldP} onChange={(e) => setOldP(e.target.value)} />
          )}
          <input className="input" type="password" placeholder="Mật khẩu mới (ít nhất 4 ký tự)" value={newP} onChange={(e) => setNewP(e.target.value)} />
          <input className="input" type="password" placeholder="Nhập lại mật khẩu mới" value={conf} onChange={(e) => setConf(e.target.value)} />
          <div className="st-row">
            <button className="btn primary" onClick={submitSet} disabled={!newP || !conf || (has && !oldP)}>
              {has ? 'Đổi mật khẩu' : 'Thiết lập mật khẩu'}
            </button>
            {has && (
              <button className="btn" onClick={submitRemove} disabled={!oldP}>
                Xóa mật khẩu
              </button>
            )}
          </div>
        </div>
      )}
      {msg && <div className={msg.ok ? 'sec-ok' : 'sec-err'}>{msg.text}</div>}
    </section>
  );
}
