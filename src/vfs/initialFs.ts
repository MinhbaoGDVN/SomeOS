import type { VfsNode, VfsTree } from './types';

export const ROOT_ID = 'root';
export const HOME_ID = 'home';
export const DESKTOP_ID = 'desk';
export const DOCS_ID = 'docs';
export const PICS_ID = 'pics';
export const MUSIC_ID = 'music';
export const WINDOWS_ID = 'windows';
export const SYSTEM32_ID = 'system32';
export const DRIVERS_ID = 'drivers';

const folder = (id: string, name: string, parentId: string | null, core = false): VfsNode => ({
  id,
  name,
  type: 'folder',
  parentId,
  ...(core ? { core: true } : {}),
});

const file = (id: string, name: string, parentId: string, content: string, core = false): VfsNode => ({
  id,
  name,
  type: 'file',
  parentId,
  content,
  ...(core ? { core: true } : {}),
});

const BIN = 'SomeOS system image v1.0 (placeholder, do not edit)\n';

export function createInitialTree(): VfsTree {
  const nodes: VfsNode[] = [
    folder(ROOT_ID, 'C:', null),
    folder('users', 'Users', ROOT_ID),
    folder(HOME_ID, 'Player', 'users'),
    folder(DESKTOP_ID, 'Desktop', HOME_ID),
    folder(DOCS_ID, 'Documents', HOME_ID),
    folder(PICS_ID, 'Pictures', HOME_ID),
    folder(MUSIC_ID, 'Music', HOME_ID),

    folder(WINDOWS_ID, 'SomeOS', ROOT_ID, true),
    folder(SYSTEM32_ID, 'System32', WINDOWS_ID, true),
    folder(DRIVERS_ID, 'drivers', SYSTEM32_ID, true),
    file('boot_ini', 'boot.ini', WINDOWS_ID, '[boot]\ntimeout=0\n'),
    file('hosts', 'hosts', SYSTEM32_ID, '127.0.0.1 localhost\n'),
    file('system_cfg', 'system.cfg', SYSTEM32_ID, '[SomeOS]\nversion=1.0\nprotected=true\n'),
    file('kernel32', 'kernel32.dll', SYSTEM32_ID, BIN, true),
    file('ntoskrnl', 'ntoskrnl.exe', SYSTEM32_ID, BIN, true),
    file('hal', 'hal.dll', SYSTEM32_ID, BIN, true),
    file('shell32', 'shell32.dll', SYSTEM32_ID, BIN, true),
    file('winload', 'winload.efi', SYSTEM32_ID, BIN, true),
    file('someos_cfg', 'someos_cfg.dat', SYSTEM32_ID, '{"boot":"ok","build":"2026.12"}\n', true),
    file('disk_sys', 'disk.sys', DRIVERS_ID, BIN, true),
    file('vfs_sys', 'vfs.sys', DRIVERS_ID, BIN, true),
    file('net_sys', 'net.sys', DRIVERS_ID, BIN),

    file(
      'welcome',
      'welcome.txt',
      DESKTOP_ID,
      'Welcome to your sandbox!\n\nDrag windows to move them, drag edges to resize.\nOpen Settings to change the wallpaper and accent color.\n',
    ),
    file(
      'ideas',
      'ideas.txt',
      DOCS_ID,
      '- Draw a cat in Paint\n- Try Minesweeper on 9x9\n- Listen to chiptune music in Music\n',
    ),
    file('shopping', 'shopping.txt', DOCS_ID, '- Bread\n- Milk tea (size M)\n- Flowers for the desk\n'),
    file('pictures_note', 'note.txt', PICS_ID, 'Paint drawings will be saved to this folder as .png.\n'),
    file('playlist', 'playlist.txt', MUSIC_ID, 'Sample playlist:\n1. Shooting Star Lo-fi\n2. Pixel Parade\n3. Gentle Drift\n'),
  ];

  return Object.fromEntries(nodes.map((n) => [n.id, n]));
}
