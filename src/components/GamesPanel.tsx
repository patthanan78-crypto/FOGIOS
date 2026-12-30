import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Anchor,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Cloud,
  Compass,
  Feather,
  Flame,
  Gamepad2,
  Heart,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Star,
  Sun,
  Trophy,
} from 'lucide-react';

type GameTab = 'snake' | 'breaker' | 'tictactoe' | 'memory';

function loadBest(key: string): number {
  try {
    const v = Number(localStorage.getItem(key));
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

function saveBest(key: string, val: number) {
  try {
    localStorage.setItem(key, String(val));
  } catch {
    // ignore storage errors
  }
}

/* ========================================================================== */
/* 1. SNAKE (Keyboard Arrows/WASD + On-screen Touch D-pad)                    */
/* ========================================================================== */
const SNAKE_GRID = 18;
type Pt = { x: number; y: number };

function randomFood(snake: Pt[]): Pt {
  let candidate: Pt;
  do {
    candidate = {
      x: Math.floor(Math.random() * SNAKE_GRID),
      y: Math.floor(Math.random() * SNAKE_GRID),
    };
  } while (snake.some((s) => s.x === candidate.x && s.y === candidate.y));
  return candidate;
}

function SnakeGame() {
  const initSnake: Pt[] = [
    { x: 9, y: 9 },
    { x: 8, y: 9 },
    { x: 7, y: 9 },
  ];
  const [snake, setSnake] = useState<Pt[]>(initSnake);
  const [food, setFood] = useState<Pt>(() => randomFood(initSnake));
  const [running, setRunning] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => loadBest('fogi_game_snake_best_v1'));

  const dirRef = useRef<Pt>({ x: 1, y: 0 });
  const nextDirRef = useRef<Pt>({ x: 1, y: 0 });
  const foodRef = useRef<Pt>(food);

  useEffect(() => {
    foodRef.current = food;
  }, [food]);

  const queueDir = useCallback((dx: number, dy: number) => {
    const cur = dirRef.current;
    if (cur.x + dx === 0 && cur.y + dy === 0) return; // no 180-degree self-reverse
    nextDirRef.current = { x: dx, y: dy };
  }, []);

  const resetGame = () => {
    const fresh: Pt[] = [
      { x: 9, y: 9 },
      { x: 8, y: 9 },
      { x: 7, y: 9 },
    ];
    dirRef.current = { x: 1, y: 0 };
    nextDirRef.current = { x: 1, y: 0 };
    const f = randomFood(fresh);
    foodRef.current = f;
    setSnake(fresh);
    setFood(f);
    setScore(0);
    setGameOver(false);
    setRunning(true);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        queueDir(0, -1);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        queueDir(0, 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        queueDir(-1, 0);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        queueDir(1, 0);
      } else if (e.key === ' ' && !gameOver) {
        e.preventDefault();
        setRunning((r) => !r);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [queueDir, gameOver]);

  useEffect(() => {
    if (!running || gameOver) return;
    const speedMs = Math.max(72, 155 - Math.floor(score / 3) * 10);
    const id = window.setInterval(() => {
      setSnake((prev) => {
        const d = nextDirRef.current;
        dirRef.current = d;
        const head = { x: prev[0].x + d.x, y: prev[0].y + d.y };
        const hitWall = head.x < 0 || head.y < 0 || head.x >= SNAKE_GRID || head.y >= SNAKE_GRID;
        const hitSelf = prev.some((seg) => seg.x === head.x && seg.y === head.y);
        if (hitWall || hitSelf) {
          setGameOver(true);
          setRunning(false);
          return prev;
        }
        const ate = head.x === foodRef.current.x && head.y === foodRef.current.y;
        const nextSnake = ate ? [head, ...prev] : [head, ...prev.slice(0, -1)];
        if (ate) {
          const nextFood = randomFood(nextSnake);
          foodRef.current = nextFood;
          setFood(nextFood);
          setScore((s) => {
            const ns = s + 1;
            setBest((b) => {
              if (ns > b) {
                saveBest('fogi_game_snake_best_v1', ns);
                return ns;
              }
              return b;
            });
            return ns;
          });
        }
        return nextSnake;
      });
    }, speedMs);
    return () => window.clearInterval(id);
  }, [running, gameOver, score]);

  const snakeSet = new Map<string, number>();
  snake.forEach((s, i) => snakeSet.set(`${s.x},${s.y}`, i));

  return (
    <div className="flex flex-col items-center gap-4 p-4">
      <div className="flex w-full max-w-[380px] items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-4 font-mono tabular-nums">
          <span>
            Score: <strong className="text-slate-900 dark:text-white">{score}</strong>
          </span>
          <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
            <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{best}</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {!gameOver && (
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500 transition-colors cursor-pointer"
            >
              {running ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{score > 0 ? 'Resume' : 'Start'}</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={resetGame}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{gameOver ? 'Play Again' : 'Reset'}</span>
          </button>
        </div>
      </div>

      {/* Game Board */}
      <div
        className="relative grid w-full max-w-[340px] aspect-square overflow-hidden rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-900 p-1 shadow-inner"
        style={{
          gridTemplateColumns: `repeat(${SNAKE_GRID}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${SNAKE_GRID}, minmax(0, 1fr))`,
        }}
      >
        {Array.from({ length: SNAKE_GRID * SNAKE_GRID }).map((_, idx) => {
          const x = idx % SNAKE_GRID;
          const y = Math.floor(idx / SNAKE_GRID);
          const sIdx = snakeSet.get(`${x},${y}`);
          const isFood = food.x === x && food.y === y;
          const isChecker = (x + y) % 2 === 0;
          return (
            <div
              key={idx}
              className={`rounded-[3px] transition-colors duration-75 ${
                sIdx === 0
                  ? 'bg-emerald-400 scale-105'
                  : sIdx !== undefined
                  ? 'bg-emerald-500/85'
                  : isFood
                  ? 'bg-rose-500 rounded-full scale-90 shadow-sm shadow-rose-400'
                  : isChecker
                  ? 'bg-slate-800/70'
                  : 'bg-slate-900'
              }`}
            />
          );
        })}

        {(!running || gameOver) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/65 text-center backdrop-blur-[2px]">
            <div className="font-display text-lg font-bold text-white">
              {gameOver ? 'Game Over' : score > 0 ? 'Paused' : 'Snake'}
            </div>
            <p className="text-xs text-slate-300">
              {gameOver ? `Final Score: ${score}` : 'Use Arrow keys, WASD, or the D-pad below'}
            </p>
            <button
              type="button"
              onClick={gameOver ? resetGame : () => setRunning(true)}
              className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{gameOver ? 'Play Again' : score > 0 ? 'Resume' : 'Start Game'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Touch / Click D-pad for phones, Surface, tablets */}
      <div className="grid grid-cols-3 gap-1.5">
        <div />
        <button
          type="button"
          aria-label="Up"
          onClick={() => queueDir(0, -1)}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
        >
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
        </button>
        <div />
        <button
          type="button"
          aria-label="Left"
          onClick={() => queueDir(-1, 0)}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Down"
          onClick={() => queueDir(0, 1)}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
        >
          <ArrowDown className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Right"
          onClick={() => queueDir(1, 0)}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/* ========================================================================== */
/* 2. BRICK BREAKER (HTML5 Canvas, Mouse/Touch + Arrow Keys)                  */
/* ========================================================================== */
const BB_W = 420;
const BB_H = 290;
const BB_ROWS = 4;
const BB_COLS = 8;
const BB_COLORS = ['#F43F5E', '#F59E0B', '#10B981', '#3B82F6'];

function makeBricks() {
  const bricks: { x: number; y: number; w: number; h: number; alive: boolean; color: string }[] = [];
  const padX = 18;
  const gap = 6;
  const bw = (BB_W - padX * 2 - gap * (BB_COLS - 1)) / BB_COLS;
  const bh = 18;
  for (let r = 0; r < BB_ROWS; r++) {
    for (let c = 0; c < BB_COLS; c++) {
      bricks.push({
        x: padX + c * (bw + gap),
        y: 34 + r * (bh + gap),
        w: bw,
        h: bh,
        alive: true,
        color: BB_COLORS[r % BB_COLORS.length],
      });
    }
  }
  return bricks;
}

function BrickBreakerGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<'ready' | 'playing' | 'won' | 'lost'>('ready');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);
  const [best, setBest] = useState(() => loadBest('fogi_game_breaker_best_v1'));

  const stateRef = useRef({
    px: BB_W / 2 - 42,
    pw: 84,
    ph: 10,
    bx: BB_W / 2,
    by: BB_H - 42,
    vx: 3.1,
    vy: -3.4,
    br: 6,
    bricks: makeBricks(),
    keys: { left: false, right: false },
    score: 0,
    lives: 3,
    level: 1,
  });

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const s = stateRef.current;

    ctx.fillStyle = '#0B101C';
    ctx.fillRect(0, 0, BB_W, BB_H);

    // Bricks
    for (const b of s.bricks) {
      if (!b.alive) continue;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 4);
      ctx.fill();
    }

    // Paddle
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.roundRect(s.px, BB_H - 22, s.pw, s.ph, 5);
    ctx.fill();

    // Ball
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(s.bx, s.by, s.br, 0, Math.PI * 2);
    ctx.fill();
  }, []);

  const resetAll = (nextLevel = 1, keepScore = false) => {
    const st = stateRef.current;
    st.px = BB_W / 2 - st.pw / 2;
    st.bx = BB_W / 2;
    st.by = BB_H - 42;
    const speed = 3.1 + (nextLevel - 1) * 0.45;
    st.vx = (Math.random() > 0.5 ? 1 : -1) * speed;
    st.vy = -(speed + 0.3);
    st.bricks = makeBricks();
    st.level = nextLevel;
    if (!keepScore) {
      st.score = 0;
      st.lives = 3;
      setScore(0);
      setLives(3);
    }
    setLevel(nextLevel);
    setStatus('playing');
    setRunning(true);
    drawFrame();
  };

  useEffect(() => {
    drawFrame();
  }, [drawFrame]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') stateRef.current.keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') stateRef.current.keys.right = true;
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') stateRef.current.keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') stateRef.current.keys.right = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useEffect(() => {
    if (!running || status !== 'playing') return;
    let raf = 0;
    const tick = () => {
      const s = stateRef.current;
      if (s.keys.left) s.px = Math.max(0, s.px - 6);
      if (s.keys.right) s.px = Math.min(BB_W - s.pw, s.px + 6);

      s.bx += s.vx;
      s.by += s.vy;

      // Walls
      if (s.bx - s.br <= 0) {
        s.bx = s.br;
        s.vx = Math.abs(s.vx);
      } else if (s.bx + s.br >= BB_W) {
        s.bx = BB_W - s.br;
        s.vx = -Math.abs(s.vx);
      }
      if (s.by - s.br <= 0) {
        s.by = s.br;
        s.vy = Math.abs(s.vy);
      }

      // Paddle bounce
      const py = BB_H - 22;
      if (
        s.vy > 0 &&
        s.by + s.br >= py &&
        s.by - s.br <= py + s.ph &&
        s.bx >= s.px - 4 &&
        s.bx <= s.px + s.pw + 4
      ) {
        const hit = (s.bx - (s.px + s.pw / 2)) / (s.pw / 2);
        const speed = Math.hypot(s.vx, s.vy);
        s.vx = hit * speed * 0.85;
        s.vy = -Math.max(2.2, Math.sqrt(Math.max(4, speed * speed - s.vx * s.vx)));
        s.by = py - s.br;
      }

      // Brick collisions
      let remaining = 0;
      for (const b of s.bricks) {
        if (!b.alive) continue;
        remaining++;
        if (
          s.bx + s.br >= b.x &&
          s.bx - s.br <= b.x + b.w &&
          s.by + s.br >= b.y &&
          s.by - s.br <= b.y + b.h
        ) {
          b.alive = false;
          remaining--;
          s.vy = -s.vy;
          s.score += 10;
          setScore(s.score);
          setBest((prev) => {
            if (s.score > prev) {
              saveBest('fogi_game_breaker_best_v1', s.score);
              return s.score;
            }
            return prev;
          });
          break;
        }
      }

      if (remaining === 0) {
        setStatus('won');
        setRunning(false);
        drawFrame();
        return;
      }

      // Missed ball
      if (s.by - s.br > BB_H) {
        s.lives -= 1;
        setLives(s.lives);
        if (s.lives <= 0) {
          setStatus('lost');
          setRunning(false);
          drawFrame();
          return;
        }
        s.bx = BB_W / 2;
        s.by = BB_H - 42;
        s.px = BB_W / 2 - s.pw / 2;
        s.vy = -Math.abs(s.vy);
      }

      drawFrame();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running, status, drawFrame]);

  const movePaddlePointer = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * BB_W;
    stateRef.current.px = Math.max(0, Math.min(BB_W - stateRef.current.pw, relX - stateRef.current.pw / 2));
    if (!running) drawFrame();
  };

  return (
    <div className="flex flex-col items-center gap-3 p-4">
      <div className="flex w-full max-w-[420px] items-center justify-between text-xs font-mono tabular-nums">
        <div className="flex items-center gap-3">
          <span>
            Score: <strong className="text-slate-900 dark:text-white">{score}</strong>
          </span>
          <span>Lv.{level}</span>
          <span>Lives: {lives}</span>
          <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
            <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{best}</span>
          </span>
        </div>
        <button
          type="button"
          onClick={() => (status === 'playing' ? setRunning((r) => !r) : resetAll(1, false))}
          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 font-sans text-xs font-medium text-white hover:bg-blue-500 cursor-pointer"
        >
          {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span>{running ? 'Pause' : status === 'playing' ? 'Resume' : 'Start'}</span>
        </button>
      </div>

      <div className="relative w-full max-w-[440px] overflow-hidden rounded-xl border border-slate-300 dark:border-slate-700 shadow-inner">
        <canvas
          ref={canvasRef}
          width={BB_W}
          height={BB_H}
          onPointerMove={(e) => movePaddlePointer(e.clientX)}
          onPointerDown={(e) => movePaddlePointer(e.clientX)}
          className="block h-auto w-full touch-none cursor-ew-resize"
        />

        {(!running || status !== 'playing') && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/65 text-center backdrop-blur-[2px]">
            <div className="font-display text-lg font-bold text-white">
              {status === 'won'
                ? `Level ${level} Clear`
                : status === 'lost'
                ? 'Game Over'
                : status === 'playing'
                ? 'Paused'
                : 'Brick Breaker'}
            </div>
            <p className="text-xs text-slate-300">
              {status === 'lost'
                ? `Final Score: ${score}`
                : 'Slide with mouse, touch, or Left/Right arrow keys'}
            </p>
            <button
              type="button"
              onClick={() => {
                if (status === 'won') resetAll(level + 1, true);
                else if (status === 'playing') setRunning(true);
                else resetAll(1, false);
              }}
              className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-sky-400 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-300 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {status === 'won' ? 'Next Level' : status === 'lost' ? 'Play Again' : status === 'playing' ? 'Resume' : 'Start Game'}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ========================================================================== */
/* 3. TIC-TAC-TOE (Smart AI or 2-Player Local)                                */
/* ========================================================================== */
const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function findWinner(board: (string | null)[]): { winner: string; line: number[] } | null {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a] as string, line };
    }
  }
  return null;
}

function pickAiMove(board: (string | null)[]): number {
  const empty = board.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0);
  // 1. Take winning move
  for (const i of empty) {
    const test = [...board];
    test[i] = 'O';
    if (findWinner(test)?.winner === 'O') return i;
  }
  // 2. Block player's win
  for (const i of empty) {
    const test = [...board];
    test[i] = 'X';
    if (findWinner(test)?.winner === 'X') return i;
  }
  // 3. Center, then corners, then random
  if (board[4] === null) return 4;
  const corners = [0, 2, 6, 8].filter((i) => board[i] === null);
  if (corners.length > 0) return corners[Math.floor(Math.random() * corners.length)];
  return empty[Math.floor(Math.random() * empty.length)] ?? -1;
}

function TicTacToeGame() {
  const [board, setBoard] = useState<(string | null)[]>(Array(9).fill(null));
  const [mode, setMode] = useState<'ai' | 'pvp'>('ai');
  const [turn, setTurn] = useState<'X' | 'O'>('X');
  const [scores, setScores] = useState({ X: 0, O: 0, draw: 0 });

  const winInfo = findWinner(board);
  const isDraw = !winInfo && board.every((c) => c !== null);

  const applyResult = (nextBoard: (string | null)[]) => {
    const w = findWinner(nextBoard);
    if (w) {
      setScores((s) => ({ ...s, [w.winner]: s[w.winner as 'X' | 'O'] + 1 }));
      return true;
    }
    if (nextBoard.every((c) => c !== null)) {
      setScores((s) => ({ ...s, draw: s.draw + 1 }));
      return true;
    }
    return false;
  };

  const handleCell = (idx: number) => {
    if (board[idx] !== null || winInfo || isDraw) return;
    const next = [...board];
    next[idx] = turn;
    setBoard(next);
    if (applyResult(next)) return;

    if (mode === 'pvp') {
      setTurn(turn === 'X' ? 'O' : 'X');
    } else {
      const aiIdx = pickAiMove(next);
      if (aiIdx >= 0) {
        const afterAi = [...next];
        afterAi[aiIdx] = 'O';
        window.setTimeout(() => {
          setBoard(afterAi);
          applyResult(afterAi);
        }, 180);
      }
    }
  };

  const newRound = () => {
    setBoard(Array(9).fill(null));
    setTurn('X');
  };

  return (
    <div className="flex flex-col items-center gap-4 p-4">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <div className="flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800/80">
          <button
            type="button"
            onClick={() => {
              setMode('ai');
              newRound();
            }}
            className={`rounded-md px-3 py-1 text-xs font-medium cursor-pointer ${
              mode === 'ai'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            vs Computer
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('pvp');
              newRound();
            }}
            className={`rounded-md px-3 py-1 text-xs font-medium cursor-pointer ${
              mode === 'pvp'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            2 Players
          </button>
        </div>

        <button
          type="button"
          onClick={newRound}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>New Round</span>
        </button>
      </div>

      <div className="flex items-center gap-6 text-xs font-mono tabular-nums">
        <span className="text-blue-600 dark:text-blue-400">
          X: <strong>{scores.X}</strong>
        </span>
        <span className="text-slate-500">
          Draws: <strong>{scores.draw}</strong>
        </span>
        <span className="text-rose-500 dark:text-rose-400">
          O: <strong>{scores.O}</strong>
        </span>
      </div>

      <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
        {winInfo
          ? `${winInfo.winner} wins this round!`
          : isDraw
          ? "It's a draw!"
          : mode === 'ai'
          ? 'Your turn (X)'
          : `Player ${turn}'s turn`}
      </div>

      <div className="grid w-full max-w-[270px] grid-cols-3 gap-2">
        {board.map((cell, idx) => {
          const isWinCell = winInfo?.line.includes(idx);
          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleCell(idx)}
              className={`flex aspect-square items-center justify-center rounded-xl border text-3xl font-bold transition-all cursor-pointer ${
                isWinCell
                  ? 'border-emerald-500 bg-emerald-500/20 scale-105'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 hover:bg-slate-100 dark:hover:bg-slate-800'
              } ${
                cell === 'X' ? 'text-blue-600 dark:text-blue-400' : 'text-rose-500 dark:text-rose-400'
              }`}
            >
              {cell}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ========================================================================== */
/* 4. MEMORY MATCH (4x4 Icon Pairs with Moves + Timer + Best Score)           */
/* ========================================================================== */
const MEMORY_ICONS = [
  { key: 'star', Icon: Star, color: 'text-amber-500' },
  { key: 'heart', Icon: Heart, color: 'text-rose-500' },
  { key: 'sun', Icon: Sun, color: 'text-orange-500' },
  { key: 'moon', Icon: Moon, color: 'text-indigo-500' },
  { key: 'flame', Icon: Flame, color: 'text-red-500' },
  { key: 'cloud', Icon: Cloud, color: 'text-sky-500' },
  { key: 'compass', Icon: Compass, color: 'text-emerald-500' },
  { key: 'anchor', Icon: Anchor, color: 'text-blue-500' },
];

function buildDeck() {
  const doubled = [...MEMORY_ICONS, ...MEMORY_ICONS].map((item, i) => ({
    uid: i,
    key: item.key,
    Icon: item.Icon,
    color: item.color,
  }));
  for (let i = doubled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [doubled[i], doubled[j]] = [doubled[j], doubled[i]];
  }
  return doubled;
}

function MemoryMatchGame() {
  const [deck, setDeck] = useState(buildDeck);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [bestMoves, setBestMoves] = useState(() => loadBest('fogi_game_memory_best_v1'));
  const lockRef = useRef(false);

  const won = matched.length === MEMORY_ICONS.length;

  useEffect(() => {
    if (won || moves === 0) return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [won, moves]);

  const restart = () => {
    lockRef.current = false;
    setDeck(buildDeck());
    setFlipped([]);
    setMatched([]);
    setMoves(0);
    setSeconds(0);
  };

  const flipCard = (idx: number) => {
    if (lockRef.current || flipped.includes(idx) || matched.includes(deck[idx].key)) return;
    const nextFlipped = [...flipped, idx];
    setFlipped(nextFlipped);
    if (nextFlipped.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const [a, b] = nextFlipped;
      if (deck[a].key === deck[b].key) {
        const nextMatched = [...matched, deck[a].key];
        setMatched(nextMatched);
        setFlipped([]);
        if (nextMatched.length === MEMORY_ICONS.length) {
          setBestMoves((prev) => {
            if (prev === 0 || nextMoves < prev) {
              saveBest('fogi_game_memory_best_v1', nextMoves);
              return nextMoves;
            }
            return prev;
          });
        }
      } else {
        lockRef.current = true;
        window.setTimeout(() => {
          setFlipped([]);
          lockRef.current = false;
        }, 620);
      }
    }
  };

  return (
    <div className="flex flex-col items-center gap-4 p-4">
      <div className="flex w-full max-w-[340px] items-center justify-between text-xs font-mono tabular-nums">
        <div className="flex items-center gap-3">
          <span>
            Moves: <strong className="text-slate-900 dark:text-white">{moves}</strong>
          </span>
          <span>{seconds}s</span>
          {bestMoves > 0 && (
            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{bestMoves}</span>
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={restart}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 font-sans text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{won ? 'Play Again' : 'Shuffle'}</span>
        </button>
      </div>

      {won && (
        <div className="rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          Matched all pairs in {moves} moves ({seconds}s)!
        </div>
      )}

      <div className="grid w-full max-w-[310px] grid-cols-4 gap-2">
        {deck.map((card, idx) => {
          const isOpen = flipped.includes(idx) || matched.includes(card.key);
          const isMatched = matched.includes(card.key);
          const CardIcon = card.Icon;
          return (
            <button
              key={card.uid}
              type="button"
              onClick={() => flipCard(idx)}
              aria-label={isOpen ? card.key : 'Hidden card'}
              className={`flex aspect-square items-center justify-center rounded-xl border transition-all cursor-pointer ${
                isMatched
                  ? 'border-emerald-500/60 bg-emerald-500/15'
                  : isOpen
                  ? 'border-blue-500/60 bg-white dark:bg-slate-800'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 hover:bg-slate-200/80 dark:hover:bg-slate-800'
              }`}
            >
              {isOpen ? (
                <CardIcon className={`h-6 w-6 ${card.color}`} aria-hidden="true" />
              ) : (
                <Feather className="h-4 w-4 text-slate-400/70" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ========================================================================== */
/* MAIN GAMES ARCADE CONTAINER                                                */
/* ========================================================================== */
const TABS: { id: GameTab; label: string }[] = [
  { id: 'snake', label: 'Snake' },
  { id: 'breaker', label: 'Brick Breaker' },
  { id: 'tictactoe', label: 'Tic-Tac-Toe' },
  { id: 'memory', label: 'Memory Match' },
];

export function GamesPanel() {
  const [tab, setTab] = useState<GameTab>('snake');

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 px-4 py-2.5 bg-slate-50/70 dark:bg-slate-900/40 shrink-0">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
          <Gamepad2 className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <span>FOGI Games</span>
        </div>
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-0.5 dark:bg-slate-800">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                tab === t.id
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="fogi-scroll flex-1 overflow-y-auto flex items-start justify-center">
        {tab === 'snake' && <SnakeGame />}
        {tab === 'breaker' && <BrickBreakerGame />}
        {tab === 'tictactoe' && <TicTacToeGame />}
        {tab === 'memory' && <MemoryMatchGame />}
      </div>
    </div>
  );
}
