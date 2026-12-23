import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type Dispatch,
  type ReactNode,
} from 'react';
import type { VfsNode, VfsTree } from './types';
import { createInitialTree } from './initialFs';
import { findCoreWithin, requiredForSubtree, requiredRoleFor } from './utils';
import { markCorrupt, takeRestore, verifyTree } from '../system/integrity';
import { useSession } from '../session/SessionContext';
import { RANK, denyMessage, type Role } from '../session/types';

const STORAGE_KEY = 'fakeos.vfs.v2';

export type VfsAction =
  | { type: 'create'; node: VfsNode }
  | { type: 'update'; id: string; content: string }
  | { type: 'rename'; id: string; name: string }
  | { type: 'trash'; id: string }
  | { type: 'restore'; id: string }
  | { type: 'purge'; id: string }
  | { type: 'reset' };

export interface CorruptInfo {
  code: string;
  detail: string;
}

export interface SystemHandlers {
  onCorrupt: (info: CorruptInfo) => void;
  onDenied: (message: string) => void;
}

function patchNode(tree: VfsTree, id: string, p: Partial<VfsNode>): VfsTree {
  const n = tree[id];
  return n ? { ...tree, [id]: { ...n, ...p } } : tree;
}

function purgeWithChildren(tree: VfsTree, id: string): VfsTree {
  const ids = new Set<string>([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const n of Object.values(tree)) {
      if (n.parentId && ids.has(n.parentId) && !ids.has(n.id)) {
        ids.add(n.id);
        grew = true;
      }
    }
  }
  const next: VfsTree = { ...tree };
  ids.forEach((k) => {
    delete next[k];
  });
  return next;
}

export function vfsReducer(tree: VfsTree, a: VfsAction): VfsTree {
  switch (a.type) {
    case 'create':
      return { ...tree, [a.node.id]: a.node };
    case 'update':
      return patchNode(tree, a.id, { content: a.content });
    case 'rename':
      return patchNode(tree, a.id, { name: a.name });
    case 'trash':
      return patchNode(tree, a.id, { deleted: true });
    case 'restore':
      return patchNode(tree, a.id, { deleted: false });
    case 'purge':
      return purgeWithChildren(tree, a.id);
    case 'reset':
      return createInitialTree();
  }
}

type Violation = { kind: 'denied'; message: string } | { kind: 'core'; info: CorruptInfo };

/**
 * Lớp kiểm tra DUY NHẤT cho mọi thay đổi VFS, áp dụng cho mọi đường (Explorer, Delete,
 * context menu, Thùng rác, PowerShell, editor...). Thứ tự:
 * 1) Quyền: tài khoản hiện tại phải đủ quyền cho cả cây con bị ảnh hưởng.
 * 2) Tệp cốt lõi: nếu đủ quyền mà vẫn phá hủy tệp cốt lõi thì BSOD.
 */
function policyViolation(tree: VfsTree, a: VfsAction, role: Role): Violation | null {
  if (a.type === 'reset') return null;

  let need: Role;
  let verb: string;
  let name: string;
  switch (a.type) {
    case 'trash':
      verb = 'xóa';
      name = tree[a.id]?.name ?? a.id;
      need = requiredForSubtree(tree, a.id);
      break;
    case 'purge':
      verb = 'xóa vĩnh viễn';
      name = tree[a.id]?.name ?? a.id;
      need = requiredForSubtree(tree, a.id);
      break;
    case 'restore':
      verb = 'khôi phục';
      name = tree[a.id]?.name ?? a.id;
      need = requiredForSubtree(tree, a.id);
      break;
    case 'update':
      verb = 'ghi đè';
      name = tree[a.id]?.name ?? a.id;
      need = requiredRoleFor(tree, a.id);
      break;
    case 'rename':
      verb = 'đổi tên';
      name = tree[a.id]?.name ?? a.id;
      need = requiredRoleFor(tree, a.id);
      break;
    case 'create':
      verb = 'tạo';
      name = a.node.name;
      need = a.node.parentId ? requiredRoleFor(tree, a.node.parentId) : 'user';
      break;
  }

  if (RANK[role] < RANK[need]) {
    return { kind: 'denied', message: denyMessage(need, verb, name, role) };
  }

  if (a.type === 'trash' || a.type === 'purge') {
    const bad = findCoreWithin(tree, a.id);
    if (bad) {
      return {
        kind: 'core',
        info: { code: 'CRITICAL_PROCESS_DIED', detail: `${a.type === 'trash' ? 'Xóa' : 'Xóa vĩnh viễn'}: ${bad.name}` },
      };
    }
  }
  if (a.type === 'update' || a.type === 'rename') {
    const n = tree[a.id];
    if (n?.core) {
      return {
        kind: 'core',
        info: { code: 'SYSTEM_CORRUPTION', detail: `${a.type === 'update' ? 'Ghi đè' : 'Đổi tên'}: ${n.name}` },
      };
    }
  }
  return null;
}

function loadTree(): VfsTree {
  const base = createInitialTree();
  let tree: VfsTree = base;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as VfsTree;
      if (parsed && typeof parsed === 'object' && parsed.root) {
        for (const [id, n] of Object.entries(base)) if (!(id in parsed)) parsed[id] = n;
        // Migration: đồng bộ tên các nút hệ thống (ví dụ "Windows" cũ -> "SomeOS").
        for (const [id, n] of Object.entries(base)) {
          const cur = parsed[id];
          if (cur && requiredRoleFor(base, id) !== 'user') cur.name = n.name;
        }
        tree = parsed;
      }
    }
  } catch {
    // Dữ liệu lưu bị hỏng: dùng cây mặc định.
  }
  tree = takeRestore(tree, base);
  const reason = verifyTree(tree, base);
  if (reason) markCorrupt(reason);
  return tree;
}

interface VfsValue {
  tree: VfsTree;
  dispatch: Dispatch<VfsAction>;
  setSystemHandlers: (h: SystemHandlers) => void;
}

const VfsCtx = createContext<VfsValue | null>(null);

export function VfsProvider({ children }: { children: ReactNode }) {
  const { role } = useSession();
  const [tree, rawDispatch] = useReducer(vfsReducer, null, () => loadTree());
  const treeRef = useRef(tree);
  treeRef.current = tree;
  const roleRef = useRef(role);
  roleRef.current = role;
  const handlersRef = useRef<SystemHandlers | null>(null);

  const dispatch = useCallback((a: VfsAction) => {
    const v = policyViolation(treeRef.current, a, roleRef.current);
    if (v?.kind === 'denied') {
      handlersRef.current?.onDenied(v.message);
      return;
    }
    if (v?.kind === 'core') {
      handlersRef.current?.onCorrupt(v.info);
      return;
    }
    rawDispatch(a);
  }, []);

  const setSystemHandlers = useCallback((h: SystemHandlers) => {
    handlersRef.current = h;
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tree));
    } catch {
      // Hết dung lượng localStorage: bỏ qua, dữ liệu vẫn sống trong phiên.
    }
  }, [tree]);

  const value = useMemo(() => ({ tree, dispatch, setSystemHandlers }), [tree, dispatch, setSystemHandlers]);
  return <VfsCtx.Provider value={value}>{children}</VfsCtx.Provider>;
}

export function useVfs(): VfsValue {
  const v = useContext(VfsCtx);
  if (!v) throw new Error('useVfs phải được dùng bên trong VfsProvider');
  return v;
}
