import type { VfsNode, VfsTree } from '../vfs/types';
import { requiredRoleFor } from '../vfs/utils';

const INTEGRITY_KEY = 'someos.integrity.v1';
const RESTORE_KEY = 'someos.restore.v1';

export interface IntegrityState {
  corrupt: boolean;
  reason: string;
  at: number;
}

export interface BackupFile {
  app: 'SomeOS';
  version: 1;
  at: number;
  nodes: VfsNode[];
}

export function readIntegrity(): IntegrityState | null {
  try {
    return JSON.parse(localStorage.getItem(INTEGRITY_KEY) ?? 'null') as IntegrityState | null;
  } catch {
    return null;
  }
}

export function isCorrupt(): boolean {
  return readIntegrity()?.corrupt === true;
}

export function markCorrupt(reason: string) {
  try {
    const state: IntegrityState = { corrupt: true, reason, at: Date.now() };
    localStorage.setItem(INTEGRITY_KEY, JSON.stringify(state));
  } catch {
    // Bỏ qua khi localStorage đầy.
  }
}

/** Kiểm tra mọi tệp cốt lõi trong bản gốc còn tồn tại và chưa bị xóa. */
export function verifyTree(tree: VfsTree, base: VfsTree): string | null {
  for (const n of Object.values(base)) {
    if (!n.core) continue;
    const cur = tree[n.id];
    if (!cur || cur.deleted) return `Thiếu tệp hệ thống: ${n.name}`;
  }
  return null;
}

export function parseBackup(text: string): BackupFile | null {
  try {
    const b = JSON.parse(text) as BackupFile;
    if (b && b.app === 'SomeOS' && Array.isArray(b.nodes)) return b;
  } catch {
    // Không phải JSON hợp lệ.
  }
  return null;
}

/** Sao lưu dữ liệu người dùng: mọi nút không thuộc vùng hệ thống. */
export function buildBackup(tree: VfsTree): BackupFile {
  const nodes = Object.values(tree).filter((n) => !n.core && requiredRoleFor(tree, n.id) === 'user');
  return { app: 'SomeOS', version: 1, at: Date.now(), nodes };
}

/** Khôi phục dữ liệu người dùng sau khi cài lại (không ghi đè tệp hệ thống). */
export function takeRestore(tree: VfsTree, base: VfsTree): VfsTree {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(RESTORE_KEY);
    localStorage.removeItem(RESTORE_KEY);
  } catch {
    return tree;
  }
  if (!raw) return tree;
  const backup = parseBackup(raw);
  if (!backup) return tree;

  const next: VfsTree = { ...tree };
  for (const n of backup.nodes) {
    if (!n || typeof n.id !== 'string' || typeof n.name !== 'string') continue;
    if (base[n.id]?.core) continue;
    if (base[n.id] && requiredRoleFor(base, n.id) !== 'user') continue;
    if (n.parentId !== null && requiredRoleFor(base, n.parentId) !== 'user') continue;
    if (n.parentId !== null && !base[n.parentId] && !next[n.parentId]) continue;
    const clean: VfsNode = { ...n };
    delete clean.core;
    next[n.id] = clean;
  }
  return next;
}

/** Cài lại SomeOS: xóa mọi dữ liệu của SomeOS, tùy chọn khôi phục từ sao lưu. */
export function reinstall(backup: BackupFile | null) {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && (k.startsWith('someos.') || k.startsWith('fakeos.'))) keys.push(k);
  }
  keys.forEach((k) => localStorage.removeItem(k));
  if (backup) localStorage.setItem(RESTORE_KEY, JSON.stringify(backup));
  window.location.reload();
}
