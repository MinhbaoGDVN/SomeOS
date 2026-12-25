import type { VfsTree } from '../vfs/types';
import { clearIntegrity } from './integrity';

const SNAP_KEY = 'someos.snapshot.v1';
const VFS_KEY = 'fakeos.vfs.v2';

export interface Snapshot {
  at: number;
  tree: VfsTree;
}

export function readSnapshot(): Snapshot | null {
  try {
    const s = JSON.parse(localStorage.getItem(SNAP_KEY) ?? 'null') as Snapshot | null;
    return s && s.tree && typeof s.at === 'number' ? s : null;
  } catch {
    return null;
  }
}

export function writeSnapshot(tree: VfsTree): Snapshot {
  const snap: Snapshot = { at: Date.now(), tree };
  try {
    localStorage.setItem(SNAP_KEY, JSON.stringify(snap));
  } catch {
    return snap;
  }
  return snap;
}

export function restoreSnapshotAndReload(): boolean {
  const snap = readSnapshot();
  if (!snap) return false;
  try {
    localStorage.setItem(VFS_KEY, JSON.stringify(snap.tree));
  } catch {
    return false;
  }
  clearIntegrity();
  window.location.reload();
  return true;
}
