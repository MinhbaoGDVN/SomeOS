export type NodeType = 'file' | 'folder';

export interface VfsNode {
  id: string;
  name: string;
  type: NodeType;
  parentId: string | null;
  /** Nội dung tệp: văn bản thuần, hoặc dataURL của ảnh PNG (từ Paint). */
  content?: string;
  deleted?: boolean;
  /** Tệp/thư mục cốt lõi của hệ thống: xóa, ghi đè hoặc đổi tên sẽ làm hỏng SomeOS. */
  core?: boolean;
}

/** Cây VFS được lưu phẳng theo id; quan hệ cha-con qua parentId. */
export type VfsTree = Record<string, VfsNode>;
