import { useEffect, useState } from 'react';

type Op = '+' | '−' | '×' | '÷';

interface CalcState {
  display: string;
  acc: number | null;
  op: Op | null;
  fresh: boolean;
}

const INIT: CalcState = { display: '0', acc: null, op: null, fresh: false };

function fmt(n: number): string {
  if (!isFinite(n)) return 'Lỗi';
  return String(parseFloat(n.toPrecision(12)));
}

function apply(a: number, op: Op, b: number): number {
  switch (op) {
    case '+':
      return a + b;
    case '−':
      return a - b;
    case '×':
      return a * b;
    case '÷':
      return b === 0 ? NaN : a / b;
  }
}

/** Máy trạng thái thuần: trả về state mới và (tuỳ chọn) dòng lịch sử. */
function step(s: CalcState, k: string): { s: CalcState; log?: string } {
  if (/^\d$/.test(k)) {
    if (s.fresh || s.display === '0') return { s: { ...s, display: k, fresh: false } };
    return { s: { ...s, display: s.display.length < 14 ? s.display + k : s.display } };
  }
  switch (k) {
    case '.':
      if (s.fresh) return { s: { ...s, display: '0.', fresh: false } };
      return { s: s.display.includes('.') ? s : { ...s, display: s.display + '.' } };
    case 'C':
      return { s: INIT };
    case '⌫':
      if (s.fresh) return { s };
      return { s: { ...s, display: s.display.length > 1 ? s.display.slice(0, -1) : '0' } };
    case '±':
      if (s.display === '0') return { s };
      return { s: { ...s, display: s.display.startsWith('-') ? s.display.slice(1) : '-' + s.display } };
    case '%':
      return { s: { ...s, display: fmt(parseFloat(s.display) / 100), fresh: true } };
    case '+':
    case '−':
    case '×':
    case '÷': {
      const cur = parseFloat(s.display);
      let acc = cur;
      let display = s.display;
      if (s.acc !== null && s.op && !s.fresh) {
        acc = apply(s.acc, s.op, cur);
        display = fmt(acc);
      }
      return { s: { display, acc, op: k as Op, fresh: true } };
    }
    case '=': {
      if (s.acc === null || !s.op) return { s };
      const cur = parseFloat(s.display);
      const r = apply(s.acc, s.op, cur);
      const log = `${fmt(s.acc)} ${s.op} ${fmt(cur)} = ${fmt(r)}`;
      return { s: { display: fmt(r), acc: null, op: null, fresh: true }, log };
    }
  }
  return { s };
}

const KEYS = [
  ['C', '±', '%', '÷'],
  ['7', '8', '9', '×'],
  ['4', '5', '6', '−'],
  ['1', '2', '3', '+'],
  ['0', '.', '⌫', '='],
];

export function Calculator() {
  const [s, setS] = useState<CalcState>(INIT);
  const [hist, setHist] = useState<string[]>([]);

  const press = (k: string) => {
    const r = step(s, k);
    setS(r.s);
    if (r.log) setHist((h) => [r.log!, ...h].slice(0, 8));
  };

  // Hỗ trợ bàn phím thật.
  useEffect(() => {
    const map: Record<string, string> = { '*': '×', '/': '÷', '-': '−', Enter: '=', Backspace: '⌫', Escape: 'C' };
    const onKey = (e: KeyboardEvent) => {
      const k = map[e.key] ?? e.key;
      if (/^[0-9.+−×÷=C⌫%]$/.test(k)) {
        e.preventDefault();
        const r = step(s, k);
        setS(r.s);
        if (r.log) setHist((h) => [r.log!, ...h].slice(0, 8));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [s]);

  return (
    <div className="calc">
      <div className="calc-hist">
        {hist.length === 0 && <span className="calc-hint">Lịch sử tính sẽ hiện ở đây</span>}
        {hist.map((h, i) => (
          <div key={i}>{h}</div>
        ))}
      </div>
      <div className="calc-display">
        <span className="calc-op">{s.op ?? ''}</span>
        <span className="calc-num">{s.display}</span>
      </div>
      <div className="calc-keys">
        {KEYS.flat().map((k) => {
          const isOp = ['÷', '×', '−', '+'].includes(k);
          const isEq = k === '=';
          const isTop = ['C', '±', '%'].includes(k);
          return (
            <button
              key={k}
              className={`calc-key${isOp ? ' op' : ''}${isEq ? ' eq' : ''}${isTop ? ' top' : ''}`}
              onClick={() => press(k)}
            >
              {k}
            </button>
          );
        })}
      </div>
    </div>
  );
}
