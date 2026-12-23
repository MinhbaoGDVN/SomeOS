import { useEffect, useState, type KeyboardEvent } from 'react';
import { useVfs } from '../vfs/VfsProvider';
import { useShell } from '../shell/ShellContext';
import { childrenOf, pathOf, requiredRoleFor, resolvePath, uid, uniqueName } from '../vfs/utils';
import { DESKTOP_ID, DOCS_ID, MUSIC_ID, PICS_ID, ROOT_ID } from '../vfs/initialFs';
import { Icon, type IconName } from '../components/Icon';
import { fileIcon } from '../components/fileIcon';
import { sfx } from '../audio/sound';

const QUICK: { id: string; label: string; icon: IconName }[] = [
  { id: DESKTOP_ID, label: 'Desktop', icon: 'folder' },
  { id: DOCS_ID, label: 'Documents', icon: 'folder' },
  { id: PICS_ID, label: 'Pictures', icon: 'image' },
  { id: MUSIC_ID, label: 'Music', icon: 'music' },
  { id: ROOT_ID, label: 'This PC', icon: 'pc' },
];

export function FileExplorer({ folderId }: { folderId: string }) {
  const { tree, dispatch } = useVfs();
  const { openNode, launch, trashNode, rename, authorize } = useShell();
  const [cwd, setCwd] = useState(folderId);
  const [history, setHistory] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');

  const cwdId = tree[cwd] ? cwd : ROOT_ID;
  const items = childrenOf(tree, cwdId);

  useEffect(() => {
    setAddress(pathOf(tree, cwdId));
    // Chỉ đồng bộ thanh địa chỉ khi đổi thư mục, không ghi đè lúc người dùng đang gõ.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cwdId]);

  const navigate = (id: string) => {
    if (id === cwdId) return;
    setHistory((h) => [...h, cwdId]);
    setCwd(id);
    setSelected(null);
    setError('');
  };

  const back = () => {
    const prev = history[history.length - 1];
    if (!prev) return;
    setHistory(history.slice(0, -1));
    setCwd(prev);
    setSelected(null);
  };

  const up = () => {
    const parent = tree[cwdId]?.parentId;
    if (parent) navigate(parent);
  };

  const goAddress = () => {
    const id = resolvePath(tree, cwdId, address);
    if (!id) {
      sfx.error();
      setError(`SomeOS không thể tìm thấy '${address}'. Kiểm tra lại tên đường dẫn.`);
      return;
    }
    const node = tree[id];
    if (node.type === 'folder') navigate(id);
    else openNode(node);
    setError('');
  };

  const doNewFile = () => {
    const id = uid();
    const name = uniqueName(tree, cwdId, 'Tài liệu mới', '.txt');
    dispatch({ type: 'create', node: { id, name, type: 'file', parentId: cwdId, content: '' } });
    setSelected(id);
    sfx.notify();
  };

  // Tạo tệp trong thư mục hệ thống cũng cần quyền tương ứng (UAC chỉ cấp cho thao tác này).
  const newFile = () => authorize(requiredRoleFor(tree, cwdId), 'tạo tệp trong', pathOf(tree, cwdId), doNewFile);

  const trashSelected = () => {
    const n = selected ? tree[selected] : undefined;
    if (!n) return;
    trashNode(n);
    setSelected(null);
  };

  const openSelected = () => {
    const n = selected ? tree[selected] : undefined;
    if (n) openNode(n);
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const n = selected ? tree[selected] : undefined;
    if (e.key === 'F2' && n) {
      e.preventDefault();
      rename(n);
    } else if (e.key === 'Delete' && n) {
      e.preventDefault();
      trashNode(n);
    }
  };

  return (
    <div className="explorer" tabIndex={0} onKeyDown={onKey}>
      <div className="ex-ribbon">
        <button className="btn ghost" onClick={back} disabled={!history.length} title="Quay lại">
          <Icon name="back" />
        </button>
        <button className="btn ghost" onClick={up} disabled={!tree[cwdId]?.parentId} title="Lên một cấp">
          <Icon name="up" />
        </button>
        <span className="sep" />
        <button className="btn ghost" onClick={newFile}>
          <Icon name="plus" /> Tệp mới
        </button>
        <button className="btn ghost" onClick={openSelected} disabled={!selected}>
          <Icon name="eye" /> Mở
        </button>
        <button className="btn ghost" onClick={() => selected && tree[selected] && rename(tree[selected])} disabled={!selected} title="Đổi tên (F2)">
          <Icon name="file" /> Đổi tên
        </button>
        <button className="btn ghost" onClick={trashSelected} disabled={!selected} title="Xóa (Delete)">
          <Icon name="bin" /> Xóa
        </button>
        <button className="btn ghost" onClick={() => launch('recycle')}>
          <Icon name="undo" /> Thùng rác
        </button>
      </div>

      <div className="ex-address">
        <Icon name="folder" size={14} className="ico-folder" />
        <input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') goAddress();
          }}
          spellCheck={false}
        />
      </div>
      {error && <div className="ex-error">{error}</div>}

      <div className="ex-body">
        <aside className="ex-side">
          {QUICK.map((q) => (
            <button key={q.id} className={`side-item${cwdId === q.id ? ' on' : ''}`} onClick={() => navigate(q.id)}>
              <Icon name={q.icon} size={14} />
              {q.label}
            </button>
          ))}
        </aside>

        <div
          className="ex-main"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          {items.length === 0 && <div className="ex-empty">Thư mục này trống.</div>}
          <div className="ex-grid">
            {items.map((n) => (
              <button
                key={n.id}
                className={`ex-item${selected === n.id ? ' sel' : ''}`}
                onPointerDown={() => setSelected(n.id)}
                onDoubleClick={() => openNode(n)}
              >
                {fileIcon(n.name, n.type, 34)}
                <span className="ex-name">{n.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="ex-status">
        {items.length} mục{selected ? ' · 1 mục đã chọn' : ''}
      </div>
    </div>
  );
}
