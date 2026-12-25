import { Component, type ReactNode } from 'react';
import { Bsod } from './Bsod';

interface Crash {
  code: string;
  detail: string;
}

interface State {
  crash: Crash | null;
  
  gen: number;
}

const toCrash = (code: string, err: unknown): Crash => {
  const e = err instanceof Error ? err : new Error(String(err));
  const detail = `${e.name}: ${e.message}`.slice(0, 160);
  return { code, detail };
};


export class SystemErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { crash: null, gen: 0 };

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { crash: toCrash('SYSTEM_SERVICE_EXCEPTION', error) };
  }

  private onError = (ev: ErrorEvent) => {
    // Ignore resource load errors (image, script) because there is no ev.error.
    if (!ev.error) return;
    this.fail(toCrash('UNHANDLED_EXCEPTION', ev.error));
  };

  private onRejection = (ev: PromiseRejectionEvent) => {
    this.fail(toCrash('UNHANDLED_PROMISE_REJECTION', ev.reason));
  };

  private fail(crash: Crash) {
    if (this.state.crash) return;
    this.setState({ crash });
  }

  private reboot = () => {
    this.setState((s) => ({ crash: null, gen: s.gen + 1 }));
  };

  componentDidMount() {
    window.addEventListener('error', this.onError);
    window.addEventListener('unhandledrejection', this.onRejection);
  }

  componentWillUnmount() {
    window.removeEventListener('error', this.onError);
    window.removeEventListener('unhandledrejection', this.onRejection);
  }

  componentDidCatch() {
    // State is updated in getDerivedStateFromError.
  }

  render() {
    if (this.state.crash) {
      return <Bsod code={this.state.crash.code} detail={this.state.crash.detail} onReboot={this.reboot} />;
    }
    return <div key={this.state.gen} className="sys-root">{this.props.children}</div>;
  }
}
