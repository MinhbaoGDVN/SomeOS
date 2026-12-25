export type NodeType = 'file' | 'folder';

export interface VfsNode {
  id: string;
  name: string;
  type: NodeType;
  parentId: string | null;
  
  content?: string;
  deleted?: boolean;
  
  core?: boolean;
}


export type VfsTree = Record<string, VfsNode>;
