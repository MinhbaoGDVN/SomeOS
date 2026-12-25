import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { useVfs } from '../vfs/VfsProvider';
import { uid, uniqueName } from '../vfs/utils';
import { DOCS_ID } from '../vfs/initialFs';
import { Icon } from '../components/Icon';
import { sfx } from '../audio/sound';

const keep = (e: MouseEvent) => e.preventDefault();

function download(name: string, data: string, mime: string) {
  const url = URL.createObjectURL(new Blob([data], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function WordEditor({ fileId }: { fileId?: string }) {
  const { tree, dispatch } = useVfs();
  const edRef = useRef<HTMLDivElement>(null);
  const [savedId, setSavedId] = useState(fileId);
  const [status, setStatus] = useState('');
  const [words, setWords] = useState(0);

  const curName = savedId && tree[savedId] ? tree[savedId].name : 'Document';
  const baseName = curName.replace(/\.doc\.html$/, '');

  const countWords = () => {
    const t = (edRef.current?.innerText ?? '').trim();
    setWords(t ? t.split(/\s+/).length : 0);
  };

  useEffect(() => {
    const src = fileId ? tree[fileId]?.content : undefined;
    if (edRef.current) edRef.current.innerHTML = src || '<p><br></p>';
    countWords();
    // Content loads only when the window opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exec = (cmd: string, val?: string) => {
    edRef.current?.focus();
    document.execCommand(cmd, false, val);
    countWords();
  };

  const save = () => {
    const html = edRef.current?.innerHTML ?? '';
    if (savedId && tree[savedId]) {
      dispatch({ type: 'update', id: savedId, content: html });
    } else {
      const id = uid();
      const name = uniqueName(tree, DOCS_ID, 'Document', '.doc.html');
      dispatch({ type: 'create', node: { id, name, type: 'file', parentId: DOCS_ID, content: html } });
      setSavedId(id);
    }
    setStatus('Saved to Documents');
    sfx.notify();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      save();
    }
  };

  const exportTxt = () => download(`${baseName}.txt`, edRef.current?.innerText ?? '', 'text/plain;charset=utf-8');
  const exportHtml = () =>
    download(
      `${baseName}.html`,
      `<!doctype html><meta charset="utf-8"><title>${baseName}</title>${edRef.current?.innerHTML ?? ''}`,
      'text/html;charset=utf-8',
    );

  return (
    <div className="wd">
      <div className="wd-bar">
        <button className="wd-btn" onMouseDown={keep} onClick={() => exec('undo')} title="Undo">
          <Icon name="undo" size={15} />
        </button>
        <button className="wd-btn" onMouseDown={keep} onClick={() => exec('redo')} title="Redo">
          <Icon name="redo" size={15} />
        </button>
        <span className="sep" />
        <select className="wd-select" defaultValue="" onChange={(e) => exec('formatBlock', e.target.value)}>
          <option value="" disabled>
            Style
          </option>
          <option value="P">Paragraph</option>
          <option value="H1">Heading 1</option>
          <option value="H2">Heading 2</option>
          <option value="H3">Heading 3</option>
        </select>
        <select className="wd-select" defaultValue="3" onChange={(e) => exec('fontSize', e.target.value)}>
          <option value="2">Small</option>
          <option value="3">Medium</option>
          <option value="4">Large</option>
          <option value="5">Extra large</option>
          <option value="6">Huge</option>
        </select>
        <span className="sep" />
        <button className="wd-btn" onMouseDown={keep} onClick={() => exec('bold')} title="Bold">
          <b>B</b>
        </button>
        <button className="wd-btn" onMouseDown={keep} onClick={() => exec('italic')} title="Italic">
          <i>I</i>
        </button>
        <button className="wd-btn" onMouseDown={keep} onClick={() => exec('underline')} title="Underline">
          <u>U</u>
        </button>
        <label className="wd-color" title="Text color">
          A
          <input type="color" defaultValue="#1f2937" onChange={(e) => exec('foreColor', e.target.value)} />
        </label>
        <span className="sep" />
        <button className="wd-btn" onMouseDown={keep} onClick={() => exec('justifyLeft')} title="Align left">
          <Icon name="alignL" size={15} />
        </button>
        <button className="wd-btn" onMouseDown={keep} onClick={() => exec('justifyCenter')} title="Align center">
          <Icon name="alignC" size={15} />
        </button>
        <button className="wd-btn" onMouseDown={keep} onClick={() => exec('justifyRight')} title="Align right">
          <Icon name="alignR" size={15} />
        </button>
        <span className="sep" />
        <button className="btn ghost" onClick={save}>
          <Icon name="check" size={14} /> Save
        </button>
        <button className="btn ghost" onClick={exportTxt}>
          <Icon name="download" size={14} /> .txt
        </button>
        <button className="btn ghost" onClick={exportHtml}>
          <Icon name="download" size={14} /> .html
        </button>
      </div>

      <div className="wd-page">
        <div
          ref={edRef}
          className="wd-editor"
          contentEditable
          suppressContentEditableWarning
          spellCheck={false}
          onInput={countWords}
          onKeyDown={onKeyDown}
        />
      </div>

      <div className="wd-status">
        <span>{curName}</span>
        <span>{words} words</span>
        <span className="wd-status-right">{status || 'Unsaved'}</span>
      </div>
    </div>
  );
}
