export type Role = 'user' | 'admin' | 'SYSTEM';

/** Thứ bậc quyền: số càng lớn càng cao. */
export const RANK: Record<Role, number> = { user: 0, admin: 1, SYSTEM: 2 };

export const ROLE_LABEL: Record<Role, string> = {
  user: 'Người dùng (user)',
  admin: 'Administrator',
  SYSTEM: 'NT AUTHORITY\\SYSTEM',
};

export const ROLE_SHORT: Record<Role, string> = {
  user: 'user',
  admin: 'Administrator',
  SYSTEM: 'SYSTEM',
};

/** Thông điệp "Truy cập bị từ chối" dùng chung cho VFS và shell. */
export function denyMessage(need: Role, verb: string, name: string, role: Role): string {
  const req = need === 'admin' ? 'Administrator hoặc SYSTEM' : ROLE_SHORT[need];
  const target = name ? ` "${name}"` : '';
  return `Truy cập bị từ chối: Cần quyền ${req} để ${verb}${target}. Tài khoản hiện tại: ${ROLE_LABEL[role]}.`;
}

/** Ba tài khoản của SomeOS theo thứ tự hiển thị ở màn hình đăng nhập. */
export const ACCOUNTS: Role[] = ['user', 'admin', 'SYSTEM'];

export const ACCOUNT_NAME: Record<Role, string> = {
  user: 'Player (user)',
  admin: 'Administrator',
  SYSTEM: 'SYSTEM',
};
