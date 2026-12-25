import { useState } from 'react';
import { useShell } from '../shell/ShellContext';
import { readSnapshot } from '../system/snapshot';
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
          Personalization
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
  const { settings, setWallpaper, setAccent, setSound, setCustomAccent } = useSettings();
  const { resetAll } = useShell();
  const wp = WALLPAPERS.find((w) => w.id === settings.wallpaper) ?? WALLPAPERS[0];

  return (
    <>
      <div className="st-preview" style={{ background: wp.css }} />

      <section className="st-section">
        <h3>Wallpaper</h3>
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
        <h3>Accent color</h3>
        <label className="st-custom">
          <span>Custom color</span>
          <input type="color" value={settings.customAccent} onChange={(e) => setCustomAccent(e.target.value)} aria-label="Custom accent color" />
        </label>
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
        <h3>Sound</h3>
        <button className={`q-tog${settings.sound ? ' on' : ''} st-toggle`} onClick={() => setSound(!settings.sound)}>
          <Icon name={settings.sound ? 'volume' : 'mute'} size={16} />
          UI sound: {settings.sound ? 'On' : 'Off'}
        </button>
      </section>

      <section className="st-section">
        <h3>About</h3>
        <div className="about">
          <Logo size={56} />
          <div>
            <div className="about-name">SomeOS</div>
            <div className="about-ver">Version 1.0 · Sandbox edition</div>
            <div className="about-ver">A simulated operating system that runs entirely in the browser.</div>
          </div>
        </div>
        <div className="st-info">
          <span>Operating system</span>
          <b>SomeOS 1.0 (Build 2026.12)</b>
          <span>Processor</span>
          <b>Virtual Core x{navigator.hardwareConcurrency || 4}</b>
          <span>Memory</span>
          <b>16 GB (simulated)</b>
          <span>Resolution</span>
          <b>
            {window.innerWidth} × {window.innerHeight}
          </b>
        </div>
      </section>

      <section className="st-section">
        <h3>Data</h3>
        <SnapshotPanel />
        <button className="btn danger" onClick={resetAll}>
          <Icon name="reset" size={14} /> Reset all data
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
  // Only accounts with enough privilege can change that account's password.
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
    setMsg({ ok: true, text: has ? 'Password changed.' : 'Password set.' });
    clearFields();
  };

  const submitRemove = () => {
    const err = removePassword(acct, oldP);
    if (err) {
      setMsg({ ok: false, text: err });
      return;
    }
    setMsg({ ok: true, text: 'Password removed for this account.' });
    clearFields();
  };

  return (
    <section className="st-section">
      <h3>Account password</h3>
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
          {ACCOUNT_NAME[acct]}: <b className={has ? 'sec-set' : 'sec-unset'}>{has ? 'Password set' : 'No password set'}</b>
        </div>
      </div>

      {!editable ? (
        <div className="sec-err">Requires {ROLE_SHORT[acct]} to change this account's password.</div>
      ) : (
        <div className="sec-form">
          {has && (
            <input className="input" type="password" placeholder="Current password" value={oldP} onChange={(e) => setOldP(e.target.value)} />
          )}
          <input className="input" type="password" placeholder="New password (at least 4 characters)" value={newP} onChange={(e) => setNewP(e.target.value)} />
          <input className="input" type="password" placeholder="Re-enter new password" value={conf} onChange={(e) => setConf(e.target.value)} />
          <div className="st-row">
            <button className="btn primary" onClick={submitSet} disabled={!newP || !conf || (has && !oldP)}>
              {has ? 'Change password' : 'Set password'}
            </button>
            {has && (
              <button className="btn" onClick={submitRemove} disabled={!oldP}>
                Remove password
              </button>
            )}
          </div>
        </div>
      )}
      {msg && <div className={msg.ok ? 'sec-ok' : 'sec-err'}>{msg.text}</div>}
    </section>
  );
}

function SnapshotPanel() {
  const { takeSnapshot, quickReset } = useShell();
  const [snap, setSnap] = useState(() => readSnapshot());
  return (
    <div className="snap">
      <div className="snap-info">{snap ? `Last snapshot: ${new Date(snap.at).toLocaleString()}` : 'No snapshot saved yet.'}</div>
      <div className="st-row">
        <button className="btn" onClick={() => { takeSnapshot(); setSnap(readSnapshot()); }}>Save snapshot</button>
        <button className="btn" onClick={quickReset} disabled={!snap}>Quick reset to snapshot</button>
      </div>
    </div>
  );
}
