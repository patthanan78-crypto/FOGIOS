import { useState } from 'react';
import { Delete } from 'lucide-react';

type Op = '+' | '-' | '*' | '/';

export function CalculatorPanel() {
  const [display, setDisplay] = useState('0');
  const [stored, setStored] = useState<number | null>(null);
  const [pendingOp, setPendingOp] = useState<Op | null>(null);
  const [resetNext, setResetNext] = useState(false);
  const [history, setHistory] = useState<string[]>([]);

  const compute = (a: number, b: number, op: Op): number => {
    switch (op) {
      case '+':
        return a + b;
      case '-':
        return a - b;
      case '*':
        return a * b;
      case '/':
        return b === 0 ? NaN : a / b;
    }
  };

  const formatNum = (val: number): string => {
    if (!Number.isFinite(val)) return 'Error';
    const rounded = Number(val.toPrecision(12));
    return String(rounded);
  };

  const inputDigit = (digit: string) => {
    if (display === 'Error') {
      setDisplay(digit);
      setResetNext(false);
      return;
    }
    if (resetNext) {
      setDisplay(digit);
      setResetNext(false);
      return;
    }
    setDisplay((curr) => (curr === '0' ? digit : curr.length < 16 ? curr + digit : curr));
  };

  const inputDecimal = () => {
    if (resetNext || display === 'Error') {
      setDisplay('0.');
      setResetNext(false);
      return;
    }
    if (!display.includes('.')) {
      setDisplay(display + '.');
    }
  };

  const handleOp = (op: Op) => {
    const val = parseFloat(display);
    if (Number.isNaN(val)) return;
    if (stored !== null && pendingOp && !resetNext) {
      const result = compute(stored, val, pendingOp);
      setStored(Number.isFinite(result) ? result : null);
      setDisplay(formatNum(result));
    } else {
      setStored(val);
    }
    setPendingOp(op);
    setResetNext(true);
  };

  const handleEquals = () => {
    if (stored === null || !pendingOp) return;
    const val = parseFloat(display);
    if (Number.isNaN(val)) return;
    const result = compute(stored, val, pendingOp);
    const formatted = formatNum(result);
    setHistory((prev) => [`${stored} ${pendingOp} ${val} = ${formatted}`, ...prev].slice(0, 5));
    setDisplay(formatted);
    setStored(null);
    setPendingOp(null);
    setResetNext(true);
  };

  const handleUnary = (kind: 'sqrt' | 'sq' | 'pct' | 'neg') => {
    const val = parseFloat(display);
    if (Number.isNaN(val)) return;
    let out = val;
    if (kind === 'sqrt') out = val < 0 ? NaN : Math.sqrt(val);
    if (kind === 'sq') out = val * val;
    if (kind === 'pct') out = val / 100;
    if (kind === 'neg') out = -val;
    setDisplay(formatNum(out));
    setResetNext(false);
  };

  const clearAll = () => {
    setDisplay('0');
    setStored(null);
    setPendingOp(null);
    setResetNext(false);
  };

  const backspace = () => {
    if (resetNext || display === 'Error') {
      setDisplay('0');
      setResetNext(false);
      return;
    }
    setDisplay((curr) => (curr.length <= 1 ? '0' : curr.slice(0, -1)));
  };

  const btnBase =
    'flex h-10 items-center justify-center rounded-xl text-xs font-semibold transition-colors cursor-pointer select-none';

  return (
    <div className="flex flex-col gap-3 p-4">
      {/* Display */}
      <div className="rounded-xl border border-slate-200/90 bg-slate-50 px-3.5 py-3 text-right dark:border-slate-800 dark:bg-slate-900/90">
        <div className="h-4 font-mono text-[11px] text-slate-400 tabular-nums truncate">
          {stored !== null && pendingOp ? `${stored} ${pendingOp}` : history[0] ?? 'FOGI Calculator'}
        </div>
        <div className="mt-0.5 font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums truncate">
          {display}
        </div>
      </div>

      {/* Keypad */}
      <div className="grid grid-cols-4 gap-2">
        <button type="button" onClick={clearAll} className={`${btnBase} bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-300`}>
          AC
        </button>
        <button type="button" onClick={() => handleUnary('neg')} className={`${btnBase} bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200`}>
          +/-
        </button>
        <button type="button" onClick={() => handleUnary('pct')} className={`${btnBase} bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200`}>
          %
        </button>
        <button type="button" onClick={() => handleOp('/')} className={`${btnBase} bg-blue-600 text-white hover:bg-blue-500`}>
          ÷
        </button>

        <button type="button" onClick={() => handleUnary('sqrt')} className={`${btnBase} bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200`}>
          √x
        </button>
        <button type="button" onClick={() => handleUnary('sq')} className={`${btnBase} bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200`}>
          x²
        </button>
        <button type="button" onClick={backspace} aria-label="Backspace" className={`${btnBase} bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200`}>
          <Delete className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button type="button" onClick={() => handleOp('*')} className={`${btnBase} bg-blue-600 text-white hover:bg-blue-500`}>
          ×
        </button>

        {['7', '8', '9'].map((d) => (
          <button key={d} type="button" onClick={() => inputDigit(d)} className={`${btnBase} bg-white border border-slate-200 text-slate-900 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:text-white dark:hover:bg-slate-700`}>
            {d}
          </button>
        ))}
        <button type="button" onClick={() => handleOp('-')} className={`${btnBase} bg-blue-600 text-white hover:bg-blue-500`}>
          −
        </button>

        {['4', '5', '6'].map((d) => (
          <button key={d} type="button" onClick={() => inputDigit(d)} className={`${btnBase} bg-white border border-slate-200 text-slate-900 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:text-white dark:hover:bg-slate-700`}>
            {d}
          </button>
        ))}
        <button type="button" onClick={() => handleOp('+')} className={`${btnBase} bg-blue-600 text-white hover:bg-blue-500`}>
          +
        </button>

        {['1', '2', '3'].map((d) => (
          <button key={d} type="button" onClick={() => inputDigit(d)} className={`${btnBase} bg-white border border-slate-200 text-slate-900 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:text-white dark:hover:bg-slate-700`}>
            {d}
          </button>
        ))}
        <button type="button" onClick={handleEquals} className={`${btnBase} row-span-2 h-full bg-emerald-600 text-white hover:bg-emerald-500`}>
          =
        </button>

        <button type="button" onClick={() => inputDigit('0')} className={`${btnBase} col-span-2 bg-white border border-slate-200 text-slate-900 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:text-white dark:hover:bg-slate-700`}>
          0
        </button>
        <button type="button" onClick={inputDecimal} className={`${btnBase} bg-white border border-slate-200 text-slate-900 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:text-white dark:hover:bg-slate-700`}>
          .
        </button>
      </div>
    </div>
  );
}
