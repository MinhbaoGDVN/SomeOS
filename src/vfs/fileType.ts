import type { AppId } from '../wm/types';
import type { VfsNode, VfsTree } from './types';
import { childrenOf } from './utils';

/** Đuôi mở rộng của tên tệp (xử lý riêng ".doc.html"). */
export function extOf(name: string): string {
  const n = name.toLowerCase();
  if (n.endsWith('.doc.html')) return '.doc.html';
  const i = n.lastIndexOf('.');
  return i > 0 ? n.slice(i) : '';
}

/** App mở mặc định cho tệp theo tên; giữ đồng bộ với định tuyến trong ShellContext. */
export function appFor(name: string): AppId {
  const n = name.toLowerCase();
  if (n.endsWith('.png')) return 'paint';
  if (n.endsWith('.doc.html')) return 'word';
  if (n.endsWith('.csv')) return 'excel';
  if (/\.(js|ts|tsx|html|css|json|md)$/.test(n)) return 'code';
  return 'notepad';
}

/** Kiểm tra tên mới cho nút; trả về thông báo lỗi hoặc null. */
export function validateName(tree: VfsTree, node: VfsNode, name: string): string | null {
  if (!name) return 'Tên không được để trống.';
  if (name.length > 120) return 'Tên quá dài (tối đa 120 ký tự).';
  if (/[\\/:*?"<>|]/.test(name)) return 'Tên không được chứa các ký tự \\ / : * ? " < > |';
  if (name === '.' || name === '..') return 'Tên không hợp lệ.';
  const taken = childrenOf(tree, node.parentId, true).some(
    (n) => n.id !== node.id && n.name.toLowerCase() === name.toLowerCase(),
  );
  if (taken) return 'Đã có tệp hoặc thư mục cùng tên trong thư mục này.';
  return null;
}
