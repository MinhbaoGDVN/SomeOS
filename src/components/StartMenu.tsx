import { useVfs } from '../vfs/VfsProvider';
import { useShell } from '../shell/ShellContext';
import { useSession } from '../session/SessionContext';
import { ROLE_SHORT } from '../session/types';
import { childrenOf } from '../vfs/utils';
import { DOCS_ID } from '../vfs/initialFs';
import { APP_IDS, APP_META } from '../wm/appMeta';
import type { AppId } from '../wm/types';
import { Icon } from './Icon';
import { Logo } from './Logo';
import { AppIcon } from './AppIcon';
import { fmtDate, fmtTime, useClock } from './useClock';
import { TRACKS } from '../audio/music';

export function StartMenu({ onLock, onDone }: { onLock: () => void; onDone: () => void }) {
  const { tree } = useVfs();
  const { launch, resetAll, reboot, openRun, switchUser } = useShell();
  const { role } = useSession();
  const now = useClock();

  const docs = childrenOf(tree, DOCS_ID);
  const latest = docs.find((n) => n.type === 'file')?.name ?? 'Empty';
  const binCount = Object.values(tree).filter((n) => n.deleted).length;

  const go = (appId: AppId) => {
    launch(appId);
    onDone();
  };

  return (
    <div className="start" data-overlay>
      <div className="start-left">
        <div className="start-brand">
          <Logo size={30} />
          <div>
            <b>SomeOS</b>
            <span>Sandbox 1.0</span>
          </div>
        </div>
        <div className="start-section">Apps</div>
        {APP_IDS.map((id) => (
          <button key={id} className="start-app" onClick={() => go(id)}>
            <AppIcon appId={id} size={28} />
            <span>{APP_META[id].title}</span>
          </button>
        ))}
        <button
          className="start-app"
          onClick={() => {
            openRun();
            onDone();
          }}
        >
          <span className="start-run"><Icon name="run" size={16} /></span>
          <span>Run... (Win+R)</span>
        </button>
      </div>

      <div className="start-right">
        <div className="start-section">Ghim nhanh</div>
        <div className="tiles">
          <button
            className="tile wide"
            style={{ background: APP_META.explorer.color }}
            onClick={() => {
              launch('explorer', { data: { folderId: DOCS_ID }, title: 'Documents' });
              onDone();
            }}
          >
            <Icon name="folder" size={24} />
            <div className="tile-title">Documents</div>
            <div className="tile-live">
              {docs.length} items · Latest: {latest}
            </div>
          </button>
          <button className="tile" style={{ background: APP_META.paint.color }} onClick={() => go('paint')}>
            <Icon name="brush" size={24} />
            <div className="tile-title">Paint</div>
            <div className="tile-live">Free drawing</div>
          </button>
          <button className="tile" style={{ background: APP_META.calc.color }} onClick={() => go('calc')}>
            <Icon name="calc" size={24} />
            <div className="tile-title">Calculator</div>
            <div className="tile-live">Quick math</div>
          </button>
          <button className="tile" style={{ background: APP_META.minesweeper.color }} onClick={() => go('minesweeper')}>
            <Icon name="mine" size={24} />
            <div className="tile-title">Minesweeper</div>
            <div className="tile-live">9x9 minefield</div>
          </button>
          <button className="tile wide" style={{ background: APP_META.music.color }} onClick={() => go('music')}>
            <Icon name="music" size={24} />
            <div className="tile-title">Music Player</div>
            <div className="tile-live">
              {TRACKS.length} tracks · {TRACKS[0].title}
            </div>
          </button>
          <button className="tile" style={{ background: APP_META.taskmgr.color }} onClick={() => go('taskmgr')}>
            <Icon name="taskmgr" size={24} />
            <div className="tile-title">Task Manager</div>
            <div className="tile-live">Processes and performance</div>
          </button>
          <button className="tile" style={{ background: APP_META.browser.color }} onClick={() => go('browser')}>
            <Icon name="globe" size={24} />
            <div className="tile-title">SomeWeb</div>
            <div className="tile-live">Web browsing and bookmarks</div>
          </button>
          <button className="tile" style={{ background: APP_META.recycle.color }} onClick={() => go('recycle')}>
            <Icon name="bin" size={24} />
            <div className="tile-title">Recycle Bin</div>
            <div className="tile-live">{binCount} items deleted</div>
          </button>
          <button className="tile" style={{ background: APP_META.code.color }} onClick={() => go('code')}>
            <Icon name="code" size={24} />
            <div className="tile-title">VS Code</div>
            <div className="tile-live">Write code and run JS</div>
          </button>
          <button className="tile" style={{ background: APP_META.word.color }} onClick={() => go('word')}>
            <Icon name="doc" size={24} />
            <div className="tile-title">Word</div>
            <div className="tile-live">Write documents</div>
          </button>
          <button className="tile" style={{ background: APP_META.excel.color }} onClick={() => go('excel')}>
            <Icon name="sheet" size={24} />
            <div className="tile-title">Excel</div>
            <div className="tile-live">Spreadsheet and formulas</div>
          </button>
          <button className="tile" style={{ background: APP_META.settings.color }} onClick={() => go('settings')}>
            <Icon name="settings" size={24} />
            <div className="tile-title">Settings</div>
            <div className="tile-live">Personalization</div>
          </button>
          <div className="tile clock-tile">
            <div className="tile-big">{fmtTime(now)}</div>
            <div className="tile-live">{fmtDate(now)}</div>
          </div>
        </div>
      </div>

      <div className="start-foot">
        <div className="start-user">
          <Icon name="user" size={16} />
          <span>
            Player · <b>{ROLE_SHORT[role]}</b>
          </span>
        </div>
        <button className="btn" onClick={resetAll}>
          <Icon name="reset" size={14} /> Reset
        </button>
        <button className="btn" onClick={reboot}>
          <Icon name="restart" size={14} /> Restart
        </button>
        <button className="btn" onClick={switchUser}>
          <Icon name="user" size={14} /> Switch account
        </button>
        <button className="btn" onClick={onLock}>
          <Icon name="lock" size={14} /> Lock
        </button>
      </div>
    </div>
  );
}
