import type { AppId } from '../wm/types';
import type { VfsNode, VfsTree } from './types';
import { childrenOf } from './utils';


export function extOf(name: string): string {
  const n = name.toLowerCase();
  if (n.endsWith('.doc.html')) return '.doc.html';
  const i = n.lastIndexOf('.');
  return i > 0 ? n.slice(i) : '';
}


export function appFor(name: string): AppId {
  const n = name.toLowerCase();
  if (n.endsWith('.png')) return 'paint';
  if (n.endsWith('.doc.html')) return 'word';
  if (n.endsWith('.csv')) return 'excel';
  if (/\.(js|ts|tsx|html|css|json|md)$/.test(n)) return 'code';
  return 'notepad';
}


export function validateName(tree: VfsTree, node: VfsNode, name: string): string | null {
  if (!name) return 'Name cannot be empty.';
  if (name.length > 120) return 'Name too long (max 120 characters).';
  if (/[\\/:*?"<>|]/.test(name)) return 'The name cannot contain these characters \\ / : * ? " < > |';
  if (name === '.' || name === '..') return 'Invalid name.';
  const taken = childrenOf(tree, node.parentId, true).some(
    (n) => n.id !== node.id && n.name.toLowerCase() === name.toLowerCase(),
  );
  if (taken) return 'A file or folder with this name already exists here.';
  return null;
}
