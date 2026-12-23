import { useState } from 'react';
import { SettingsProvider } from './settings/SettingsContext';
import { SessionProvider } from './session/SessionContext';
import { VfsProvider } from './vfs/VfsProvider';
import { WindowManagerProvider } from './wm/WindowManager';
import { ShellProvider } from './shell/ShellContext';
import { Desktop } from './components/Desktop';
import { BootFlow } from './components/BootFlow';
import { SignIn } from './components/SignIn';
import { Recovery } from './components/Recovery';
import { isCorrupt } from './system/integrity';

type Phase = 'boot' | 'lock' | 'signin' | 'desktop' | 'recovery';

const startPhase = (): Phase => (isCorrupt() ? 'recovery' : 'boot');

export default function App() {
  const [phase, setPhase] = useState<Phase>(startPhase);

  return (
    <SettingsProvider>
      <SessionProvider>
        <VfsProvider>
          <WindowManagerProvider>
            <ShellProvider onReboot={() => setPhase(startPhase())} onSwitchUser={() => setPhase('signin')}>
              {phase === 'desktop' ? (
                <Desktop onLock={() => setPhase('lock')} />
              ) : phase === 'recovery' ? (
                <Recovery />
              ) : phase === 'signin' ? (
                <SignIn onDone={() => setPhase('desktop')} />
              ) : (
                <BootFlow initial={phase} onDone={() => setPhase('desktop')} />
              )}
            </ShellProvider>
          </WindowManagerProvider>
        </VfsProvider>
      </SessionProvider>
    </SettingsProvider>
  );
}
