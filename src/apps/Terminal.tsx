import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useVfs } from '../vfs/VfsProvider';
import { childrenOf, pathOf, resolvePath } from '../vfs/utils';
import { HOME_ID, ROOT_ID } from '../vfs/initialFs';
import { sfx } from '../audio/sound';
import { useSession } from '../session/SessionContext';
import { ROLE_LABEL, type Role } from '../session/types';
import { useShell } from '../shell/ShellContext';

interface Line {
  text: string;
  kind?: 'cmd' | 'err' | 'info';
}

const bannerFor = (role: Role): Line[] => [
  { text: 'SomeOS PowerShell' },
  { text: '(C) SomeOS. Sandbox mode.' },
  { text: `Current role: ${ROLE_LABEL[role]}`, kind: 'info' },
  { text: '' },
  { text: "Type 'help' to see the command list." },
  { text: '' },
];

const HELP: Line[] = [
  { text: 'Available commands:' },
  { text: '  help                   Show help' },
  { text: '  ls, dir               List the current folder' },
  { text: '  cd <path>            Change folder (cd .. to go up)' },
  { text: '  cat, type <file>    View file contents' },
  { text: '  echo <text>          Print the text back' },
  { text: '  date                   Show the system date and time' },
  { text: '  whoami                 Show the user and role' },
  { text: '  sudo <cmd> / elevate  Elevate to Administrator (UAC)' },
  { text: '  psexec -s              Switch to NT AUTHORITY\\SYSTEM (UAC)' },
  { text: '  taskmgr              Open Task Manager' },
  { text: '  someweb               Open SomeWeb (alias: browser, edge, chrome)' },
  { text: '  bsod, crash            Trigger a system error (BSOD)' },
  { text: '  clear, cls             Clear the screen' },
];

const promptTag = (r: Role) => (r === 'SYSTEM' ? '[SYSTEM] ' : r === 'admin' ? '[Admin] ' : '');

export function Terminal() {
  const { tree, dispatch } = useVfs();
  const { role, guard } = useSession();
  const { crash, launch } = useShell();
  const [cwd, setCwd] = useState(HOME_ID);
  const [lines, setLines] = useState<Line[]>(() => bannerFor(role));
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const cwdId = tree[cwd] ? cwd : ROOT_ID;
  const prompt = `PS ${promptTag(role)}${pathOf(tree, cwdId)}> `;

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  const exec = (raw: string): Line[] => {
    const parts = raw.trim().split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const args = parts.slice(1);

    switch (cmd) {
      case 'help':
        return HELP;

      case 'ls':
      case 'dir': {
        const kids = childrenOf(tree, cwdId);
        const out: Line[] = [{ text: `    Folder: ${pathOf(tree, cwdId)}` }, { text: '' }];
        for (const n of kids) {
          const tag = n.type === 'folder' ? '<DIR>      ' : `${String(n.content?.length ?? 0).padStart(9)} `;
          out.push({ text: `${tag} ${n.name}` });
        }
        if (!kids.length) out.push({ text: '(empty)' });
        return out;
      }

      case 'cd':
      case 'chdir': {
        const target = args.join(' ');
        if (!target) return [{ text: pathOf(tree, cwdId) }];
        const id = resolvePath(tree, cwdId, target);
        if (!id) {
          sfx.error();
          return [{ text: 'The specified path was not found.', kind: 'err' }];
        }
        if (tree[id].type !== 'folder') {
          sfx.error();
          return [{ text: 'This path is not a folder.', kind: 'err' }];
        }
        setCwd(id);
        return [];
      }

      case 'cat':
      case 'type': {
        const name = args.join(' ');
        if (!name) return [{ text: 'Usage: cat <file>', kind: 'err' }];
        const id = resolvePath(tree, cwdId, name);
        const node = id ? tree[id] : undefined;
        if (!node || node.type !== 'file') {
          sfx.error();
          return [{ text: 'File not found.', kind: 'err' }];
        }
        if (node.content?.startsWith('data:image')) return [{ text: `[PNG image, ${node.name}] Open with Paint to view.`, kind: 'info' }];
        return (node.content ?? '').split(/\r?\n/).map((t) => ({ text: t }));
      }

      case 'echo':
        return [{ text: args.join(' ') }];

      case 'date':
        return [{ text: new Date().toLocaleString('vi-VN') }];

      case 'whoami':
        return [
          { text: 'someos-pc\\player' },
          { text: `Role: ${ROLE_LABEL[role]}`, kind: 'info' },
        ];

      case 'sudo':
      case 'elevate': {
        const rest = args.join(' ');
        guard(
          'admin',
          () => {
            const extra = rest ? exec(rest) : [];
            setLines((prev) => [...prev, { text: 'Elevated to Administrator.', kind: 'info' }, ...extra]);
          },
          rest ? `Run: ${rest}` : 'Terminal PowerShell',
        );
        return [];
      }

      case 'psexec': {
        if (!args.includes('-s')) return [{ text: 'Usage: psexec -s', kind: 'err' }];
        guard(
          'SYSTEM',
          () =>
            setLines((prev) => [
              ...prev,
              { text: 'Switched to NT AUTHORITY\\SYSTEM. System32 is unlocked for writing.', kind: 'info' },
            ]),
          'PsExec (SYSTEM privilege)',
          true,
        );
        return [];
      }

      case 'someweb':
      case 'browser':
      case 'edge':
      case 'chrome':
        launch('browser');
        return [{ text: 'Opening SomeWeb...', kind: 'info' }];

      case 'taskmgr':
        launch('taskmgr');
        return [{ text: 'Opening Task Manager...', kind: 'info' }];

      case 'bsod':
      case 'crash':
        crash('MANUALLY_INITIATED_CRASH');
        return [];

      default:
        sfx.error();
        return [
          {
            text: `'${parts[0]}' is not recognized as an internal or external command. Type 'help' to see the list.`,
            kind: 'err',
          },
        ];
    }
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const raw = input;
    const cmd = raw.trim().split(/\s+/)[0]?.toLowerCase();
    setInput('');
    if (cmd === 'clear' || cmd === 'cls') {
      setLines([]);
      return;
    }
    const out = raw.trim() ? exec(raw) : [];
    setLines((prev) => [...prev, { text: prompt + raw, kind: 'cmd' }, ...out]);
  };

  return (
    <div className="term" onClick={() => inputRef.current?.focus()}>
      <div className="term-scroll" ref={scrollRef}>
        {lines.map((l, i) => (
          <div key={i} className={`term-line ${l.kind ?? ''}`}>
            {l.text || '\u00a0'}
          </div>
        ))}
        <div className="term-input-row">
          <span>{prompt}</span>
          <input
            ref={inputRef}
            className="term-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKey}
            spellCheck={false}
            autoFocus
          />
        </div>
      </div>
    </div>
  );
}
