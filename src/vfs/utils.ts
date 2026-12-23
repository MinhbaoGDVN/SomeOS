import type { VfsNode, VfsTree } from './types';
import { ROOT_ID, SYSTEM32_ID, WINDOWS_ID } from './initialFs';
import type { Role } from '../session/types';

export const uid = () => Math.random().toString(36).slice(2, 10);

/** Con trực tiếp của một thư mục, thư mục lên trước, sắp theo tên. */
export function childrenOf(tree: VfsTree, parentId: string | null, includeDeleted = false): VfsNode[] {
  return Object.values(tree)
    .filter((n) => n.parentId === parentId && (includeDeleted || !n.deleted))
    .sort((a, b) => {
      if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
}

/** Đường dẫn kiểu SomeOS, ví dụ C:\Users\Player */
export function pathOf(tree: VfsTree, id: string): string {
  const parts: string[] = [];
  let cur: VfsNode | undefined = tree[id];
  while (cur) {
    parts.unshift(cur.name);
    cur = cur.parentId ? tree[cur.parentId] : undefined;
  }
  return parts.join('\\');
}

/** Phân giải đường dẫn tương đối hoặc tuyệt đối. Trả về id hoặc null. */
export function resolvePath(tree: VfsTree, cwdId: string, input: string): string | null {
  const raw = input.trim();
  if (!raw) return cwdId;

  let cur = cwdId;
  let segs = raw.split(/[\\/]+/);

  const absolute = /^[a-zA-Z]:/.test(raw) || /^[\\/]/.test(raw);
  if (absolute) {
    cur = ROOT_ID;
    segs = segs.map((s) => s.replace(/^[a-zA-Z]:/, ''));
  }
  segs = segs.filter(Boolean);

  for (const s of segs) {
    if (s === '.') continue;
    if (s === '..') {
      cur = tree[cur]?.parentId ?? cur;
      continue;
    }
    const hit = childrenOf(tree, cur).find((c) => c.name.toLowerCase() === s.toLowerCase());
    if (!hit) return null;
    cur = hit.id;
  }
  return cur;
}

/** Tên không trùng trong thư mục: "Tài liệu mới.txt", "Tài liệu mới (2).txt", ... */
export function uniqueName(tree: VfsTree, parentId: string, base: string, ext: string): string {
  const taken = new Set(childrenOf(tree, parentId, true).map((n) => n.name.toLowerCase()));
  let name = `${base}${ext}`;
  let i = 2;
  while (taken.has(name.toLowerCase())) name = `${base} (${i++})${ext}`;
  return name;
}

/** Quyền tối thiểu để ghi/xóa nút này: System32 cần SYSTEM, mọi tệp trong thư mục hệ thống C:\SomeOS cần Administrator. */
export function requiredRoleFor(tree: VfsTree, id: string): Role {
  let cur: VfsNode | undefined = tree[id];
  let inWindows = false;
  while (cur) {
    if (cur.id === WINDOWS_ID) inWindows = true;
    cur = cur.parentId ? tree[cur.parentId] : undefined;
  }
  return inWindows ? 'admin' : 'user';
}

/** Tìm nút cốt lõi nằm trong id (chính nó hoặc con cháu), hoặc undefined. */
export function findCoreWithin(tree: VfsTree, id: string): VfsNode | undefined {
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop()!;
    const n = tree[cur];
    if (!n) continue;
    if (n.core) return n;
    for (const c of Object.values(tree)) if (c.parentId === cur) stack.push(c.id);
  }
  return undefined;
}

/**
 * Quyền tối thiểu để xóa/đổi tên/ghi đè cả cây con: lấy mức cao nhất trong cây.
 * Xóa thư mục cha (ví dụ C:) cũng phải có quyền để xóa System32 bên trong.
 */
export function requiredForSubtree(tree: VfsTree, id: string): Role {
  let need: Role = 'user';
  const stack = [id];
  const seen = new Set<string>();
  while (stack.length) {
    const cur = stack.pop()!;
    if (seen.has(cur)) continue;
    seen.add(cur);
    if (!tree[cur]) continue;
    if (requiredRoleFor(tree, cur) !== 'user') need = 'admin';
    for (const c of Object.values(tree)) if (c.parentId === cur) stack.push(c.id);
  }
  return need;
}
