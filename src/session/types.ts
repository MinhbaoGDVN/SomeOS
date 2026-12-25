export type Role = 'user' | 'admin' | 'SYSTEM';


export const RANK: Record<Role, number> = { user: 0, admin: 1, SYSTEM: 2 };

export const ROLE_LABEL: Record<Role, string> = {
  user: 'User (user)',
  admin: 'Administrator',
  SYSTEM: 'NT AUTHORITY\\SYSTEM',
};

export const ROLE_SHORT: Record<Role, string> = {
  user: 'user',
  admin: 'Administrator',
  SYSTEM: 'SYSTEM',
};


export function denyMessage(need: Role, verb: string, name: string, role: Role): string {
  const req = need === 'admin' ? 'Administrator or SYSTEM' : ROLE_SHORT[need];
  const target = name ? ` "${name}"` : '';
  return `Access denied: requires ${req} to ${verb}${target}. Current account: ${ROLE_LABEL[role]}.`;
}


export const ACCOUNTS: Role[] = ['user', 'admin', 'SYSTEM'];

export const ACCOUNT_NAME: Record<Role, string> = {
  user: 'Player (user)',
  admin: 'Administrator',
  SYSTEM: 'SYSTEM',
};
