import { useEffect, useState, type MouseEvent } from 'react';
import { Icon } from '../components/Icon';

const R = 9;
const C = 9;
const MINES = 10;

interface Cell {
  mine: boolean;
  open: boolean;
  flag: boolean;
  n: number;
}
type Board = Cell[][];
type Status = 'ready' | 'playing' | 'won' | 'lost';

const emptyBoard = (): Board =>
  Array.from({ length: R }, () =>
    Array.from({ length: C }, () => ({ mine: false, open: false, flag: false, n: 0 })),
  );

function neighbors(r: number, c: number): [number, number][] {
  const out: [number, number][] = [];
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < R && nc >= 0 && nc < C) out.push([nr, nc]);
    }
  return out;
}

/** Tạo bàn chơi sau lần nhấn đầu, đảm bảo ô đầu và các ô lân cận an toàn. */
function build(r0: number, c0: number): Board {
  const b = emptyBoard();
  let placed = 0;
  while (placed < MINES) {
    const r = Math.floor(Math.random() * R);
    const c = Math.floor(Math.random() * C);
    if (b[r][c].mine || (Math.abs(r - r0) <= 1 && Math.abs(c - c0) <= 1)) continue;
    b[r][c].mine = true;
    placed++;
  }
  for (let r = 0; r < R; r++)
    for (let c = 0; c < C; c++)
      b[r][c].n = neighbors(r, c).filter(([y, x]) => b[y][x].mine).length;
  return b;
}

const cloneBoard = (b: Board): Board => b.map((row) => row.map((x) => ({ ...x })));

function reveal(b: Board, r: number, c: number) {
  const stack: [number, number][] = [[r, c]];
  while (stack.length) {
    const [y, x] = stack.pop()!;
    const cell = b[y][x];
    if (cell.open || cell.flag) continue;
    cell.open = true;
    if (cell.n === 0 && !cell.mine) {
      for (const [ny, nx] of neighbors(y, x)) if (!b[ny][nx].open) stack.push([ny, nx]);
    }
  }
}

export function Minesweeper() {
  const [board, setBoard] = useState<Board | null>(null);
  const [status, setStatus] = useState<Status>('ready');
  const [secs, setSecs] = useState(0);

  useEffect(() => {
    if (status !== 'playing') return;
    const t = window.setInterval(() => setSecs((s) => Math.min(999, s + 1)), 1000);
    return () => window.clearInterval(t);
  }, [status]);

  const view = board ?? emptyBoard();
  const flags = board ? board.flat().filter((c) => c.flag).length : 0;
  const over = status === 'won' || status === 'lost';

  const restart = () => {
    setBoard(null);
    setStatus('ready');
    setSecs(0);
  };

  const onLeft = (r: number, c: number) => {
    if (over) return;
    const b = board ? cloneBoard(board) : build(r, c);
    if (b[r][c].flag || b[r][c].open) return;

    if (b[r][c].mine) {
      b.forEach((row) => row.forEach((x) => {
        if (x.mine) x.open = true;
      }));
      setBoard(b);
      setStatus('lost');
      return;
    }

    reveal(b, r, c);
    const won = b.every((row) => row.every((x) => x.mine || x.open));
    setBoard(b);
    setStatus(won ? 'won' : 'playing');
  };

  const onRight = (e: MouseEvent, r: number, c: number) => {
    e.preventDefault();
    if (!board || over || board[r][c].open) return;
    const b = cloneBoard(board);
    b[r][c].flag = !b[r][c].flag;
    setBoard(b);
  };

  const message = status === 'won' ? 'Thắng rồi!' : status === 'lost' ? 'Trúng mìn!' : 'Chuột trái: mở · Chuột phải: cắm cờ';

  return (
    <div className="ms">
      <div className="ms-head">
        <div className="ms-counter">{String(MINES - flags).padStart(3, '0')}</div>
        <button className="btn" onClick={restart}>
          {over ? 'Chơi lại' : 'Làm mới'}
        </button>
        <div className="ms-counter">{String(secs).padStart(3, '0')}</div>
      </div>
      <div className="ms-msg">{message}</div>
      <div className="ms-grid">
        {view.map((row, r) =>
          row.map((cell, c) => {
            const cls = ['ms-cell'];
            if (cell.open) cls.push('open');
            if (cell.open && cell.mine) cls.push('mine');
            return (
              <button
                key={`${r}-${c}`}
                className={cls.join(' ')}
                onClick={() => onLeft(r, c)}
                onContextMenu={(e) => onRight(e, r, c)}
                aria-label={`Ô ${r + 1},${c + 1}`}
              >
                {cell.open && cell.mine ? (
                  <Icon name="mine" size={16} />
                ) : cell.open && cell.n > 0 ? (
                  <span className={`n${cell.n}`}>{cell.n}</span>
                ) : cell.flag ? (
                  <Icon name="flag" size={16} className="ico-flag" />
                ) : null}
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
}
