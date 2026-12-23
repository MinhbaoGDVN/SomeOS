import type { WindowState } from '../wm/types';
import { HOME_ID } from '../vfs/initialFs';
import { FileExplorer } from './FileExplorer';
import { Notepad } from './Notepad';
import { Terminal } from './Terminal';
import { RecycleBin } from './RecycleBin';
import { Paint } from './Paint';
import { Calculator } from './Calculator';
import { Minesweeper } from './Minesweeper';
import { SettingsApp } from './SettingsApp';
import { MusicPlayer } from './MusicPlayer';
import { CodeEditor } from './CodeEditor';
import { WordEditor } from './WordEditor';
import { SpreadsheetApp } from './SpreadsheetApp';
import { TaskManager } from './TaskManager';
import { Browser } from './Browser';

/** Ánh xạ appId -> component. Thêm app mới: khai báo trong wm/appMeta.ts rồi thêm case ở đây. */
export function renderApp(win: WindowState) {
  switch (win.appId) {
    case 'explorer':
      return <FileExplorer folderId={win.data.folderId ?? HOME_ID} />;
    case 'notepad':
      return <Notepad fileId={win.data.fileId} />;
    case 'terminal':
      return <Terminal />;
    case 'recycle':
      return <RecycleBin />;
    case 'paint':
      return <Paint fileId={win.data.fileId} />;
    case 'calc':
      return <Calculator />;
    case 'minesweeper':
      return <Minesweeper />;
    case 'settings':
      return <SettingsApp />;
    case 'music':
      return <MusicPlayer />;
    case 'code':
      return <CodeEditor fileId={win.data.fileId} />;
    case 'word':
      return <WordEditor fileId={win.data.fileId} />;
    case 'excel':
      return <SpreadsheetApp fileId={win.data.fileId} />;
    case 'taskmgr':
      return <TaskManager />;
    case 'browser':
      return <Browser startUrl={win.data.url} />;
  }
}
