/** Lưới bảng tính và bộ tính công thức: SUM, AVERAGE/AVG, MIN, MAX, + - * / và tham chiếu ô. */

export const ROWS = 20;
export const COLS = 15;

export const colName = (c: number) => String.fromCharCode(65 + c);
export const addr = (r: number, c: number) => `${colName(c)}${r + 1}`;

export class FormulaError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

export const emptyGrid = (): string[][] =>
  Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => ''));

type Cell = number | string | null;
type Arg = { n: number } | { range: number[] };

const REF = /^\$?([A-Za-z]{1,2})\$?(\d+)$/;
const TOKEN = /\s*(\$?[A-Za-z]{1,2}\$?\d+|\d+(?:\.\d+)?|[A-Za-z]+|[-+*/():,])/y;

export function parseRef(tok: string): { r: number; c: number } | null {
  const m = REF.exec(tok);
  if (!m) return null;
  const col = m[1].toUpperCase().split('').reduce((acc, ch) => acc * 26 + (ch.charCodeAt(0) - 64), 0) - 1;
  return { r: parseInt(m[2], 10) - 1, c: col };
}

function tokenize(src: string): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < src.length) {
    if (/^\s*$/.test(src.slice(i))) break;
    TOKEN.lastIndex = i;
    const m = TOKEN.exec(src);
    if (!m) throw new FormulaError('#ERR');
    out.push(m[1]);
    i = TOKEN.lastIndex;
  }
  return out;
}

function cellValue(grid: string[][], r: number, c: number, stack: Set<string>): Cell {
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) throw new FormulaError('#REF!');
  const raw = (grid[r]?.[c] ?? '').trim();
  if (raw === '') return null;
  if (raw.startsWith('=')) return evalCell(grid, r, c, stack);
  return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(raw) ? Number(raw) : raw;
}

function evalCell(grid: string[][], r: number, c: number, stack: Set<string>): Cell {
  const key = addr(r, c);
  if (stack.has(key)) throw new FormulaError('#CIRC!');
  stack.add(key);
  try {
    return evalFormula(grid, (grid[r][c] ?? '').trim().slice(1), stack);
  } finally {
    stack.delete(key);
  }
}

function evalFormula(grid: string[][], src: string, stack: Set<string>): Cell {
  const t = tokenize(src);
  if (t.length === 0) throw new FormulaError('#ERR');
  if (t.length === 1) {
    const ref = parseRef(t[0]);
    if (ref) return cellValue(grid, ref.r, ref.c, stack);
  }

  let p = 0;
  const peek = () => t[p];
  const eat = (x: string) => {
    if (t[p] !== x) throw new FormulaError('#ERR');
    p++;
  };
  const num = (v: Cell): number => {
    if (v === null) return 0;
    if (typeof v === 'number') return v;
    throw new FormulaError('#VALUE!');
  };
  const refNum = (tok: string): number => {
    const ref = parseRef(tok);
    if (!ref) throw new FormulaError('#REF!');
    return num(cellValue(grid, ref.r, ref.c, stack));
  };
  const rangeVals = (a: string, b: string): number[] => {
    const A = parseRef(a);
    const B = parseRef(b);
    if (!A || !B) throw new FormulaError('#REF!');
    const out: number[] = [];
    for (let r = Math.min(A.r, B.r); r <= Math.max(A.r, B.r); r++)
      for (let c = Math.min(A.c, B.c); c <= Math.max(A.c, B.c); c++) {
        const v = cellValue(grid, r, c, stack);
        if (typeof v === 'number') out.push(v);
      }
    return out;
  };

  const fn = (name: string): number => {
    const args: Arg[] = [];
    if (peek() === ')') {
      p++;
    } else {
      for (;;) {
        const a = t[p];
        const b = t[p + 1];
        if (a !== undefined && parseRef(a) && b === ':') {
          const end = t[p + 2];
          if (end === undefined || !parseRef(end)) throw new FormulaError('#REF!');
          args.push({ range: rangeVals(a, end) });
          p += 3;
        } else {
          args.push({ n: expr() });
        }
        if (peek() === ',') {
          p++;
          continue;
        }
        eat(')');
        break;
      }
    }
    const nums = args.flatMap((x) => ('range' in x ? x.range : [x.n]));
    switch (name) {
      case 'SUM':
        return nums.reduce((s, v) => s + v, 0);
      case 'AVERAGE':
      case 'AVG':
        if (!nums.length) throw new FormulaError('#DIV/0!');
        return nums.reduce((s, v) => s + v, 0) / nums.length;
      case 'MIN':
        return nums.length ? Math.min(...nums) : 0;
      case 'MAX':
        return nums.length ? Math.max(...nums) : 0;
      default:
        throw new FormulaError('#NAME?');
    }
  };

  const primary = (): number => {
    const tok = t[p++];
    if (tok === undefined) throw new FormulaError('#ERR');
    if (tok === '(') {
      const v = expr();
      eat(')');
      return v;
    }
    if (/^\d/.test(tok)) return parseFloat(tok);
    if (parseRef(tok)) {
      if (peek() === ':') throw new FormulaError('#VALUE!');
      return refNum(tok);
    }
    if (/^[A-Za-z]+$/.test(tok) && peek() === '(') {
      p++;
      return fn(tok.toUpperCase());
    }
    throw new FormulaError('#NAME?');
  };

  const factor = (): number => {
    if (peek() === '-') {
      p++;
      return -factor();
    }
    if (peek() === '+') {
      p++;
      return factor();
    }
    return primary();
  };

  const term = (): number => {
    let v = factor();
    while (peek() === '*' || peek() === '/') {
      const op = t[p++];
      const r = factor();
      if (op === '/') {
        if (r === 0) throw new FormulaError('#DIV/0!');
        v /= r;
      } else {
        v *= r;
      }
    }
    return v;
  };

  const expr = (): number => {
    let v = term();
    while (peek() === '+' || peek() === '-') {
      const op = t[p++];
      const r = term();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  };

  const result = expr();
  if (p < t.length) throw new FormulaError('#ERR');
  return result;
}

function show(v: Cell): string {
  if (v === null) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(parseFloat(v.toPrecision(10))) : '#NUM!';
  return v;
}

/** Tính toàn bộ lưới, trả về chuỗi hiển thị cho từng ô. */
export function computeGrid(grid: string[][]): string[][] {
  return Array.from({ length: ROWS }, (_, r) =>
    Array.from({ length: COLS }, (_, c) => {
      const raw = (grid[r]?.[c] ?? '').trim();
      if (!raw.startsWith('=')) return raw;
      try {
        return show(evalCell(grid, r, c, new Set()));
      } catch (e) {
        return e instanceof FormulaError ? e.code : '#ERR';
      }
    }),
  );
}

export function parseCsv(text: string): string[][] {
  const grid = emptyGrid();
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field);
  rows.push(row);
  rows.forEach((rw, r) =>
    rw.forEach((v, c) => {
      if (r < ROWS && c < COLS) grid[r][c] = v;
    }),
  );
  return grid;
}

export function toCsv(grid: string[][]): string {
  let maxR = 0;
  let maxC = 0;
  grid.forEach((row, r) =>
    row.forEach((v, c) => {
      if (v !== '') {
        maxR = Math.max(maxR, r + 1);
        maxC = Math.max(maxC, c + 1);
      }
    }),
  );
  const lines: string[] = [];
  for (let r = 0; r < maxR; r++) {
    const cells: string[] = [];
    for (let c = 0; c < maxC; c++) {
      const v = grid[r][c] ?? '';
      cells.push(/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    }
    lines.push(cells.join(','));
  }
  return lines.join('\n');
}
