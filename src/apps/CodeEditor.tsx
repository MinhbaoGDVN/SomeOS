import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useVfs } from '../vfs/VfsProvider';
import { childrenOf, pathOf } from '../vfs/utils';
import { ROOT_ID } from '../vfs/initialFs';
import { Icon } from '../components/Icon';
import { fileIcon } from '../components/fileIcon';
import { sfx } from '../audio/sound';
import { useShell } from '../shell/ShellContext';

interface OutLine {
  kind: 'log' | 'error' | 'info';
  text: string;
}

const LANG: Record<string, string> = {
  js: 'JavaScript', ts: 'TypeScript', tsx: 'TSX', html: 'HTML', css: 'CSS', json: 'JSON', md: 'Markdown', txt: 'Plain Text',
};
const langOf = (name: string) => LANG[name.split('.').pop()?.toLowerCase() ?? ''] ?? 'Plain Text';

/** Trang chạy JS cách ly trong iframe sandbox; console và lỗi được gửi về bằng postMessage. */
function runnerDoc(code: string): string {
  return [
    '<!doctype html><html><body><script>',
    "var send=function(t,a){parent.postMessage({__vsc:1,t:t,a:a.map(function(x){if(typeof x==='string')return x;try{return JSON.stringify(x)}catch(e){return String(x)}})},'*')};",
    "['log','info','warn','error'].forEach(function(k){console[k]=function(){send(k==='error'?'error':'log',Array.prototype.slice.call(arguments))}});",
    "window.addEventListener('error',function(e){send('error',[e.message+(e.lineno?' (dòng '+e.lineno+')':'')])});",
    'try{(0,eval)(' + JSON.stringify(code) + ')}catch(e){send("error",[String(e)])}',
    "send('done',[]);",
    '</' + 'script></body></html>',
  ].join('\n');
}

export function CodeEditor({ fileId }: { fileId?: string }) {
  const { tree, dispatch } = useVfs();
  const { launch, saveNode } = useShell();
  const [tabs, setTabs] = useState<string[]>(fileId ? [fileId] : []);
  const [active, setActive] = useState<string | null>(fileId ?? null);
  const [buffers, setBuffers] = useState<Record<string, string>>({});
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [panel, setPanel] = useState<'output' | 'preview'>('output');
  const [output, setOutput] = useState<OutLine[]>([]);
  const [runId, setRunId] = useState(0);
  const [runCode, setRunCode] = useState<string | null>(null);
  const [pos, setPos] = useState({ line: 1, col: 1 });
  const taRef = useRef<HTMLTextAreaElement>(null);
  const gutRef = useRef<HTMLDivElement>(null);

  const activeNode = active ? tree[active] : undefined;
  const text = activeNode ? buffers[activeNode.id] ?? activeNode.content ?? '' : '';
  const isDirty = (id: string) => buffers[id] !== undefined && buffers[id] !== (tree[id]?.content ?? '');
  const isHtml = !!activeNode && /\.html$/i.test(activeNode.name);
  const isJs = !!activeNode && /\.(js|ts)$/i.test(activeNode.name);

  // Nhận output từ iframe chạy code.
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      const d = e.data;
      if (!d || d.__vsc !== 1) return;
      if (d.t === 'done') {
        setOutput((o) => [...o, { kind: 'info', text: '— Hoàn tất' }]);
        return;
      }
      setOutput((o) => [...o, { kind: d.t === 'error' ? 'error' : 'log', text: (d.a as string[]).join(' ') }]);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  const openFile = (id: string) => {
    const n = tree[id];
    if (!n || n.type !== 'file') return;
    setTabs((t) => (t.includes(id) ? t : [...t, id]));
    setActive(id);
    setPos({ line: 1, col: 1 });
  };

  const closeTab = (id: string) => {
    if (isDirty(id) && !window.confirm('Tệp có thay đổi chưa lưu. Đóng và bỏ thay đổi?')) return;
    const rest = tabs.filter((t) => t !== id);
    setTabs(rest);
    setBuffers((b) => {
      const n = { ...b };
      delete n[id];
      return n;
    });
    if (active === id) setActive(rest[rest.length - 1] ?? null);
  };

  const setText = (value: string) => {
    if (!activeNode) return;
    setBuffers((b) => ({ ...b, [activeNode.id]: value }));
  };

  const updatePos = (el: HTMLTextAreaElement) => {
    const before = el.value.slice(0, el.selectionStart);
    setPos({ line: before.split('\n').length, col: before.length - before.lastIndexOf('\n') });
  };

  const save = () => {
    if (!activeNode) return;
    saveNode(activeNode.id, text, () =>
      setBuffers((b) => {
        const n = { ...b };
        delete n[activeNode.id];
        return n;
      }),
    );
    sfx.notify();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      save();
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const el = e.currentTarget;
      const s = el.selectionStart;
      const en = el.selectionEnd;
      setText(el.value.slice(0, s) + '  ' + el.value.slice(en));
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = s + 2;
      });
    }
  };

  const run = () => {
    if (!activeNode || !isJs) return;
    setPanel('output');
    setOutput([]);
    setRunCode(text);
    setRunId((id) => id + 1);
  };

  const isOpen = (id: string) => (expanded[id] === undefined ? true : expanded[id]);
  const toggle = (id: string) => setExpanded((e) => ({ ...e, [id]: !isOpen(id) }));

  const renderTree = (parent: string | null, depth: number): ReactNode[] =>
    childrenOf(tree, parent).flatMap((n) => {
      const row = (
        <button
          key={n.id}
          className={`ce-tree-item${active === n.id ? ' on' : ''}`}
          style={{ paddingLeft: 8 + depth * 12 }}
          onClick={() => (n.type === 'folder' ? toggle(n.id) : openFile(n.id))}
        >
          {n.type === 'folder' ? (
            <span className="ce-chevron">{isOpen(n.id) ? '▾' : '▸'}</span>
          ) : (
            <span className="ce-chevron" />
          )}
          {fileIcon(n.name, n.type, 14)}
          <span className="ce-tree-name">{n.name}</span>
          {n.type === 'file' && isDirty(n.id) && <span className="ce-dirty" />}
        </button>
      );
      if (n.type === 'folder' && isOpen(n.id)) return [row, ...renderTree(n.id, depth + 1)];
      return [row];
    });

  const lineCount = text.split('\n').length;

  return (
    <div className="ce">
      <aside className="ce-side">
        <div className="ce-side-title">EXPLORER</div>
        <div className="ce-side-list">{renderTree(ROOT_ID, 0)}</div>
      </aside>

      <div className="ce-main">
        <div className="ce-tabs">
          {tabs.map((id) => {
            const n = tree[id];
            if (!n) return null;
            return (
              <div key={id} className={`ce-tab${active === id ? ' on' : ''}`} onClick={() => setActive(id)}>
                {fileIcon(n.name, n.type, 13)}
                <span>{n.name}</span>
                {isDirty(id) && <span className="ce-dirty" />}
                <button
                  className="ce-x"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeTab(id);
                  }}
                  aria-label="Đóng tab"
                >
                  <Icon name="close" size={11} />
                </button>
              </div>
            );
          })}
        </div>

        <div className="ce-toolbar">
          <button className="btn ghost" onClick={save} disabled={!activeNode}>
            <Icon name="check" size={14} /> Lưu (Ctrl+S)
          </button>
          <button className="btn ghost" onClick={run} disabled={!isJs}>
            <Icon name="play" size={14} /> Chạy JS
          </button>
          {isHtml && (
            <button
              className="btn ghost"
              onClick={() => setPanel(panel === 'preview' ? 'output' : 'preview')}
            >
              <Icon name="eye" size={14} /> {panel === 'preview' ? 'Ẩn xem trước' : 'Xem trước HTML'}
            </button>
          )}

          {isHtml && (
            <button
              className="btn ghost"
              onClick={() => activeNode && launch('browser', { data: { url: 'someos://vfs/' + pathOf(tree, activeNode.id).replace(/\\/g, '/') } })}
            >
              <Icon name="globe" size={14} /> Mở trong SomeWeb
            </button>
          )}
        </div>

        {activeNode ? (
          <div className="ce-editor">
            <div className="ce-gutter" ref={gutRef}>
              {Array.from({ length: lineCount }, (_, i) => (
                <div key={i} className={i + 1 === pos.line ? 'on' : ''}>
                  {i + 1}
                </div>
              ))}
            </div>
            <textarea
              ref={taRef}
              className="ce-text"
              value={text}
              spellCheck={false}
              wrap="off"
              onChange={(e) => {
                setText(e.target.value);
                updatePos(e.currentTarget);
              }}
              onKeyDown={onKeyDown}
              onKeyUp={(e) => updatePos(e.currentTarget)}
              onClick={(e) => updatePos(e.currentTarget)}
              onScroll={(e) => {
                if (gutRef.current) gutRef.current.scrollTop = e.currentTarget.scrollTop;
              }}
            />
          </div>
        ) : (
          <div className="ce-welcome">
            <Icon name="code" size={40} />
            <p>Chọn một tệp trong Explorer để bắt đầu chỉnh sửa.</p>
          </div>
        )}

        {(runCode !== null || panel === 'preview') && (
          <div className="ce-panel">
            <div className="ce-panel-bar">
              <button className={`ce-ptab${panel === 'output' ? ' on' : ''}`} onClick={() => setPanel('output')}>
                Output
              </button>
              {isHtml && (
                <button className={`ce-ptab${panel === 'preview' ? ' on' : ''}`} onClick={() => setPanel('preview')}>
                  Preview
                </button>
              )}
            </div>
            {panel === 'output' ? (
              <div className="ce-output">
                {output.length === 0 && <div className="ce-out info">Nhấn "Chạy JS" để xem kết quả.</div>}
                {output.map((l, i) => (
                  <div key={i} className={`ce-out ${l.kind}`}>
                    {l.text}
                  </div>
                ))}
              </div>
            ) : (
              <iframe
                title="preview"
                className="ce-preview"
                sandbox="allow-scripts"
                srcDoc={text}
              />
            )}
          </div>
        )}

        {runCode !== null && (
          <iframe
            key={runId}
            title="runner"
            sandbox="allow-scripts"
            srcDoc={runnerDoc(runCode)}
            style={{ display: 'none' }}
          />
        )}

        <div className="ce-status">
          <span>{activeNode ? langOf(activeNode.name) : '—'}</span>
          <span>
            Dòng {pos.line}, Cột {pos.col}
          </span>
          <span>UTF-8</span>
          <span className="ce-status-right">{activeNode && isDirty(activeNode.id) ? 'Chưa lưu' : 'Sẵn sàng'}</span>
        </div>
      </div>
    </div>
  );
}
