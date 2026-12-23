import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useVfs } from '../vfs/VfsProvider';
import { resolvePath, uid } from '../vfs/utils';
import { HOME_ID } from '../vfs/initialFs';
import type { VfsTree } from '../vfs/types';
import { Icon, type IconName } from '../components/Icon';
import { Logo } from '../components/Logo';

const BM_KEY = 'someos.browser.bookmarks.v1';
const HIST_KEY = 'someos.browser.history.v1';
const BAR_KEY = 'someos.browser.bar.v1';
const SEARCH = 'https://www.bing.com/search?q=';

interface Entry {
  url: string;
  title: string;
}
interface Tab {
  id: string;
  stack: Entry[];
  idx: number;
  reload: number;
}
interface Bookmark {
  url: string;
  title: string;
}
interface HistItem {
  url: string;
  title: string;
  at: number;
}

const DEFAULT_BM: Bookmark[] = [
  { url: 'https://vi.wikipedia.org', title: 'Wikipedia' },
  { url: 'https://developer.mozilla.org', title: 'MDN Web Docs' },
  { url: 'https://example.com', title: 'Example' },
  { url: 'someos://about', title: 'Giới thiệu SomeOS' },
];

const SHORTCUTS: Bookmark[] = [
  ...DEFAULT_BM,
  { url: 'someos://bookmarks', title: 'Dấu trang' },
  { url: 'someos://history', title: 'Lịch sử' },
];

const INTERNAL_TITLES: Record<string, string> = {
  home: 'Tab mới',
  about: 'Giới thiệu SomeOS',
  bookmarks: 'Dấu trang',
  history: 'Lịch sử',
};

function load<T>(key: string, fallback: T): T {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? 'null') as T | null;
    return v ?? fallback;
  } catch {
    return fallback;
  }
}

function store(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Bỏ qua khi localStorage đầy.
  }
}

/** Chuyển đầu vào của người dùng thành URL: địa chỉ, someos://, hoặc tìm kiếm. */
export function normalize(input: string): string {
  const s = input.trim();
  if (!s) return 'someos://home';
  if (/^someos:\/\//i.test(s)) {
    const rest = s.slice(9);
    return /^vfs\//i.test(rest) ? 'someos://vfs/' + rest.slice(4) : 'someos://' + rest.toLowerCase();
  }
  if (/^https?:\/\//i.test(s)) return s;
  if (!/\s/.test(s) && /^[^\s/]+\.[a-z]{2,}(\/.*)?$/i.test(s)) return 'https://' + s;
  return SEARCH + encodeURIComponent(s);
}

type Kind = { kind: 'internal'; name: string } | { kind: 'vfs'; path: string } | { kind: 'web'; host: string };

export function kindOf(url: string): Kind {
  if (url.startsWith('someos://vfs/')) return { kind: 'vfs', path: url.slice(13) };
  if (url.startsWith('someos://')) return { kind: 'internal', name: url.slice(9) };
  let host = '';
  try {
    host = new URL(url).host;
  } catch {
    // URL không hợp lệ: để host rỗng.
  }
  return { kind: 'web', host };
}

function vfsLookup(tree: VfsTree, path: string): string | null {
  try {
    return resolvePath(tree, HOME_ID, decodeURIComponent(path));
  } catch {
    return null;
  }
}

function titleFor(url: string, tree: VfsTree): string {
  const k = kindOf(url);
  if (k.kind === 'internal') return INTERNAL_TITLES[k.name] ?? k.name;
  if (k.kind === 'vfs') {
    const id = vfsLookup(tree, k.path);
    const n = id ? tree[id] : undefined;
    const m = n?.content?.match(/<title>([^<]*)<\/title>/i);
    return m?.[1]?.trim() || n?.name || 'Tệp';
  }
  return k.host || url;
}

function newTab(url: string, tree: VfsTree): Tab {
  return { id: uid(), stack: [{ url, title: titleFor(url, tree) }], idx: 0, reload: 0 };
}

/** Biểu tượng trang: logo SomeOS cho trang nội bộ, favicon cho web, địa cầu nếu không tải được. */
function Fav({ url, size = 14 }: { url: string; size?: number }) {
  const k = kindOf(url);
  const [bad, setBad] = useState(false);
  if (k.kind === 'internal') return <Logo size={size} />;
  if (k.kind === 'web' && k.host && !bad) {
    return (
      <img
        className="br-fav"
        src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(k.host)}&sz=64`}
        width={size}
        height={size}
        alt=""
        onError={() => setBad(true)}
      />
    );
  }
  return <Icon name="globe" size={size} />;
}

function HomePage({ onGo }: { onGo: (q: string) => void }) {
  const [q, setQ] = useState('');
  return (
    <div className="br-home">
      <Logo size={64} />
      <h2>SomeWeb</h2>
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          onGo(q);
        }}
      >
        <input className="br-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm kiếm hoặc nhập địa chỉ" autoFocus />
      </form>
      <div className="br-quick">
        {SHORTCUTS.map((s) => (
          <button key={s.url} className="br-qk" onClick={() => onGo(s.url)}>
            <span className="br-qk-glyph">
              <Fav url={s.url} size={22} />
            </span>
            <span>{s.title}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function AboutPage() {
  return (
    <div className="br-internal br-about">
      <Logo size={72} />
      <h2>SomeOS 1.0</h2>
      <p>SomeWeb là trình duyệt chạy trong SomeOS. Trang web bên ngoài được hiển thị qua khung iframe, nên một số trang có thể không hiển thị được.</p>
      <p>Dùng nút mở ngoài trên thanh công cụ để xem trang trong tab trình duyệt thật.</p>
    </div>
  );
}

function BookmarkPage({ bookmarks, onOpen, onRemove }: { bookmarks: Bookmark[]; onOpen: (u: string) => void; onRemove: (u: string) => void }) {
  return (
    <div className="br-internal br-list">
      <h2>Dấu trang</h2>
      {bookmarks.length === 0 && <div className="br-msg">Chưa có dấu trang nào.</div>}
      {bookmarks.map((b) => (
        <div key={b.url} className="br-row">
          <button className="br-row-main" onClick={() => onOpen(b.url)}>
            <Fav url={b.url} />
            <span className="br-row-title">{b.title}</span>
            <span className="br-row-url">{b.url}</span>
          </button>
          <button className="br-x" onClick={() => onRemove(b.url)} aria-label="Xóa dấu trang">
            <Icon name="close" size={11} />
          </button>
        </div>
      ))}
    </div>
  );
}

function HistoryPage({ history, onOpen, onClear }: { history: HistItem[]; onOpen: (u: string) => void; onClear: () => void }) {
  return (
    <div className="br-internal br-list">
      <div className="br-head">
        <h2>Lịch sử</h2>
        <button className="btn ghost" onClick={onClear} disabled={!history.length}>
          Xóa lịch sử
        </button>
      </div>
      {history.length === 0 && <div className="br-msg">Chưa có lịch sử duyệt web.</div>}
      {history.map((h, i) => (
        <button key={i} className="br-row" onClick={() => onOpen(h.url)}>
          <Fav url={h.url} />
          <span className="br-row-title">{h.title}</span>
          <span className="br-row-url">{new Date(h.at).toLocaleString('vi-VN')}</span>
        </button>
      ))}
    </div>
  );
}

export function Browser({ startUrl }: { startUrl?: string }) {
  const { tree } = useVfs();
  const [first] = useState(() => newTab(normalize(startUrl ?? 'someos://home'), tree));
  const [tabs, setTabs] = useState<Tab[]>([first]);
  const [activeId, setActiveId] = useState(first.id);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(() => load(BM_KEY, DEFAULT_BM));
  const [history, setHistory] = useState<HistItem[]>(() => load(HIST_KEY, []));
  const [barOn, setBarOn] = useState<boolean>(() => load(BAR_KEY, true));
  const [addr, setAddr] = useState('');
  const [editing, setEditing] = useState(false);
  const urlRef = useRef<HTMLInputElement>(null);

  useEffect(() => store(BM_KEY, bookmarks), [bookmarks]);
  useEffect(() => store(HIST_KEY, history), [history]);
  useEffect(() => store(BAR_KEY, barOn), [barOn]);

  const tab = tabs.find((t) => t.id === activeId) ?? tabs[0];
  const entry = tab.stack[tab.idx];
  const k = kindOf(entry.url);

  useEffect(() => {
    if (!editing) setAddr(entry.url);
    // Đồng bộ thanh địa chỉ khi đổi tab hoặc đổi trang.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry.url, activeId]);

  const updateTab = (id: string, fn: (t: Tab) => Tab) => setTabs((ts) => ts.map((t) => (t.id === id ? fn(t) : t)));

  const navigate = (input: string, opts?: { tabId?: string; replace?: boolean }) => {
    const target = normalize(input);
    const id = opts?.tabId ?? activeId;
    const title = titleFor(target, tree);
    updateTab(id, (t) => {
      if (opts?.replace) return { ...t, stack: t.stack.map((e, i) => (i === t.idx ? { url: target, title } : e)) };
      const stack = [...t.stack.slice(0, t.idx + 1), { url: target, title }];
      return { ...t, stack, idx: stack.length - 1 };
    });
    if (target !== 'someos://home') setHistory((h) => [{ url: target, title, at: Date.now() }, ...h].slice(0, 200));
    setEditing(false);
  };

  const go = (delta: number) =>
    updateTab(tab.id, (t) => ({ ...t, idx: Math.min(t.stack.length - 1, Math.max(0, t.idx + delta)) }));

  const reload = () => updateTab(tab.id, (t) => ({ ...t, reload: t.reload + 1 }));

  const addTab = (url = 'someos://home') => {
    const t = newTab(normalize(url), tree);
    setTabs((ts) => [...ts, t]);
    setActiveId(t.id);
    setEditing(false);
  };

  const closeTab = (id: string) => {
    if (tabs.length === 1) {
      const t = newTab('someos://home', tree);
      setTabs([t]);
      setActiveId(t.id);
      return;
    }
    const i = tabs.findIndex((t) => t.id === id);
    const rest = tabs.filter((t) => t.id !== id);
    setTabs(rest);
    if (id === activeId) setActiveId(rest[Math.max(0, i - 1)].id);
  };

  const isBm = bookmarks.some((b) => b.url === entry.url);
  const toggleBm = () =>
    setBookmarks((bs) => (isBm ? bs.filter((b) => b.url !== entry.url) : [...bs, { url: entry.url, title: entry.title }]));

  const openExternal = () => window.open(entry.url, '_blank', 'noopener,noreferrer');

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const key = e.key.toLowerCase();
    if (key === 't') {
      e.preventDefault();
      addTab();
    } else if (key === 'w') {
      e.preventDefault();
      closeTab(activeId);
    } else if (key === 'l') {
      e.preventDefault();
      urlRef.current?.focus();
      urlRef.current?.select();
    }
  };

  const vfsNode = k.kind === 'vfs' ? (() => {
    const id = vfsLookup(tree, k.path);
    return id ? tree[id] : undefined;
  })() : undefined;

  const renderPage = () => {
    if (k.kind === 'internal') {
      switch (k.name) {
        case 'home':
          return <HomePage onGo={(q) => navigate(q)} />;
        case 'about':
          return <AboutPage />;
        case 'bookmarks':
          return (
            <BookmarkPage
              bookmarks={bookmarks}
              onOpen={(u) => navigate(u)}
              onRemove={(u) => setBookmarks((bs) => bs.filter((b) => b.url !== u))}
            />
          );
        case 'history':
          return <HistoryPage history={history} onOpen={(u) => navigate(u)} onClear={() => setHistory([])} />;
        default:
          return <div className="br-internal"><div className="br-msg">Trang nội bộ không tồn tại: someos://{k.name}</div></div>;
      }
    }
    if (k.kind === 'vfs') {
      if (!vfsNode || vfsNode.type !== 'file') {
        return <div className="br-internal"><div className="br-msg">Không tìm thấy tệp: {k.path}</div></div>;
      }
      return <iframe key={tab.reload} title={vfsNode.name} srcDoc={vfsNode.content ?? ''} sandbox="allow-scripts allow-forms" className="br-frame" />;
    }
    return (
      <iframe
        key={tab.reload}
        title={k.host}
        src={entry.url}
        sandbox="allow-scripts allow-forms allow-same-origin allow-popups"
        className="br-frame"
      />
    );
  };

  return (
    <div className="br" onKeyDown={onKey}>
      <div className="br-tabs">
        {tabs.map((t) => {
          const e = t.stack[t.idx];
          return (
            <div key={t.id} className={`br-tab${t.id === activeId ? ' on' : ''}`} onClick={() => setActiveId(t.id)} title={e.title}>
              <Fav url={e.url} />
              <span className="br-tab-title">{e.title}</span>
              <button
                className="br-x"
                onClick={(ev) => {
                  ev.stopPropagation();
                  closeTab(t.id);
                }}
                aria-label="Đóng tab"
              >
                <Icon name="close" size={11} />
              </button>
            </div>
          );
        })}
        <button className="br-newtab" onClick={() => addTab()} title="Tab mới (Ctrl+T)" aria-label="Tab mới">
          <Icon name="plus" size={14} />
        </button>
      </div>

      <div className="br-toolbar">
        <button className="br-btn" onClick={() => go(-1)} disabled={tab.idx === 0} title="Quay lại">
          <Icon name="back" size={16} />
        </button>
        <button className="br-btn" onClick={() => go(1)} disabled={tab.idx >= tab.stack.length - 1} title="Tiến tới">
          <Icon name="forward" size={16} />
        </button>
        <button className="br-btn" onClick={reload} title="Tải lại">
          <Icon name="restart" size={16} />
        </button>
        <button className="br-btn" onClick={() => navigate('someos://home')} title="Trang chủ">
          <Icon name="home" size={16} />
        </button>
        <form
          className="br-url"
          onSubmit={(e) => {
            e.preventDefault();
            navigate(addr);
          }}
        >
          <Fav url={entry.url} />
          <input
            ref={urlRef}
            value={editing ? addr : entry.url}
            onFocus={(e) => {
              setEditing(true);
              setAddr(entry.url);
              e.currentTarget.select();
            }}
            onBlur={() => setEditing(false)}
            onChange={(e) => setAddr(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setEditing(false);
                e.currentTarget.blur();
              }
            }}
            spellCheck={false}
            aria-label="Thanh địa chỉ"
          />
        </form>
        <button className={`br-btn${isBm ? ' on' : ''}`} onClick={toggleBm} title={isBm ? 'Xóa dấu trang' : 'Lưu dấu trang'}>
          <Icon name="star" size={16} />
        </button>
        {k.kind === 'web' && (
          <button className="br-btn" onClick={openExternal} title="Mở trong tab trình duyệt thật">
            <Icon name="external" size={16} />
          </button>
        )}
        <button className={`br-btn${barOn ? ' on' : ''}`} onClick={() => setBarOn((v) => !v)} title="Hiện/ẩn thanh dấu trang">
          <Icon name="menu" size={16} />
        </button>
      </div>

      {barOn && (
        <div className="br-bar">
          {bookmarks.map((b) => (
            <button key={b.url} className="br-bm" onClick={() => navigate(b.url)} title={b.url}>
              <Fav url={b.url} />
              {b.title}
            </button>
          ))}
        </div>
      )}

      {k.kind === 'web' && (
        <div className="br-info">
          <Icon name="info" size={14} />
          <span>Một số trang không cho phép hiển thị trong khung nhúng. Nếu trang trống hoặc bị chặn, hãy mở trong tab trình duyệt thật.</span>
          <button className="btn ghost" onClick={openExternal}>
            <Icon name="external" size={13} /> Mở trong tab trình duyệt thật
          </button>
        </div>
      )}

      <div className="br-page">{renderPage()}</div>
    </div>
  );
}

export type { IconName };
