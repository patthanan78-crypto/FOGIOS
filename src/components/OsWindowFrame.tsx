import React, { useRef } from 'react';
import { Maximize2, Minimize2, Minus, X } from 'lucide-react';
import type { WindowRect, WindowState } from '../types/os';

type ResizeDir = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

interface OsWindowFrameProps {
  win: WindowState;
  isActive: boolean;
  onFocus: () => void;
  onClose: () => void;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  onMove: (x: number, y: number) => void;
  onResize: (rect: WindowRect) => void;
  boundsRef: React.RefObject<HTMLDivElement | null>;
  children: React.ReactNode;
}

const MIN_WIDTH = 300;
const MIN_HEIGHT = 220;

export function OsWindowFrame({
  win,
  isActive,
  onFocus,
  onClose,
  onMinimize,
  onToggleMaximize,
  onMove,
  onResize,
  boundsRef,
  children,
}: OsWindowFrameProps) {
  const dragState = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const resizeState = useRef<{
    dir: ResizeDir;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    originW: number;
    originH: number;
  } | null>(null);

  if (!win.isOpen || win.isMinimized) return null;

  const isMax = Boolean(win.isMaximized);

  const handlePointerDownHeader = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (isMax) return;
    onFocus();
    dragState.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: win.x,
      originY: win.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMoveHeader = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState.current) return;
    const bounds = boundsRef.current?.getBoundingClientRect();
    const maxW = bounds ? Math.max(8, bounds.width - 100) : 900;
    const maxH = bounds ? Math.max(40, bounds.height - 86) : 520;
    const nextX = Math.max(0, Math.min(maxW, dragState.current.originX + (e.clientX - dragState.current.startX)));
    const nextY = Math.max(36, Math.min(maxH, dragState.current.originY + (e.clientY - dragState.current.startY)));
    onMove(nextX, nextY);
  };

  const handlePointerUpHeader = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragState.current) {
      dragState.current = null;
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleResizeDown = (dir: ResizeDir) => (e: React.PointerEvent<HTMLDivElement>) => {
    if (isMax) return;
    e.stopPropagation();
    onFocus();
    const bounds = boundsRef.current?.getBoundingClientRect();
    const renderedW = bounds ? Math.min(win.width, Math.max(MIN_WIDTH, bounds.width - 24)) : win.width;
    const renderedH = bounds ? Math.min(win.height, Math.max(MIN_HEIGHT, bounds.height - 56)) : win.height;
    resizeState.current = {
      dir,
      startX: e.clientX,
      startY: e.clientY,
      originX: win.x,
      originY: win.y,
      originW: renderedW,
      originH: renderedH,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleResizeMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = resizeState.current;
    if (!st) return;
    const bounds = boundsRef.current?.getBoundingClientRect();
    const maxRight = bounds ? bounds.width : 1280;
    const maxBottom = bounds ? bounds.height - 4 : 640;

    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;

    let x = st.originX;
    let y = st.originY;
    let w = st.originW;
    let h = st.originH;

    if (st.dir.includes('e')) {
      w = Math.max(MIN_WIDTH, Math.min(maxRight - x, st.originW + dx));
    }
    if (st.dir.includes('s')) {
      h = Math.max(MIN_HEIGHT, Math.min(maxBottom - y, st.originH + dy));
    }
    if (st.dir.includes('w')) {
      const nextX = Math.max(0, Math.min(st.originX + st.originW - MIN_WIDTH, st.originX + dx));
      w = st.originW + (st.originX - nextX);
      x = nextX;
    }
    if (st.dir.includes('n')) {
      const nextY = Math.max(36, Math.min(st.originY + st.originH - MIN_HEIGHT, st.originY + dy));
      h = st.originH + (st.originY - nextY);
      y = nextY;
    }

    onResize({ x, y, width: w, height: h });
  };

  const handleResizeUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (resizeState.current) {
      resizeState.current = null;
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const frameStyle: React.CSSProperties = isMax
    ? {
        left: '0px',
        top: '36px',
        width: '100%',
        height: 'calc(100% - 36px)',
        zIndex: win.zIndex + 5,
      }
    : {
        left: `${win.x}px`,
        top: `${win.y}px`,
        width: `min(${win.width}px, calc(100% - ${Math.max(0, win.x)}px))`,
        height: `min(${win.height}px, calc(100% - ${Math.max(36, win.y)}px))`,
        zIndex: win.zIndex,
      };

  const resizeHandles: { dir: ResizeDir; className: string }[] = [
    { dir: 'n', className: 'top-0 inset-x-3 h-2 cursor-ns-resize' },
    { dir: 's', className: 'bottom-0 inset-x-3 h-2 cursor-ns-resize' },
    { dir: 'w', className: 'left-0 inset-y-3 w-2 cursor-ew-resize' },
    { dir: 'e', className: 'right-0 inset-y-3 w-2 cursor-ew-resize' },
    { dir: 'nw', className: 'top-0 left-0 h-3.5 w-3.5 cursor-nwse-resize' },
    { dir: 'ne', className: 'top-0 right-0 h-3.5 w-3.5 cursor-nesw-resize' },
    { dir: 'sw', className: 'bottom-0 left-0 h-3.5 w-3.5 cursor-nesw-resize' },
    { dir: 'se', className: 'bottom-0 right-0 h-4 w-4 cursor-nwse-resize' },
  ];

  return (
    <div
      onMouseDown={onFocus}
      style={frameStyle}
      className={`absolute flex flex-col overflow-hidden border transition-shadow duration-150 ${
        isMax ? 'rounded-none border-x-0 border-b-0' : 'rounded-xl'
      } ${
        isActive
          ? 'border-slate-300/90 dark:border-slate-700 shadow-2xl shadow-slate-900/20 dark:shadow-black/50'
          : 'border-slate-200/75 dark:border-slate-800/90 shadow-lg shadow-slate-900/10 dark:shadow-black/30 opacity-95'
      } bg-white/94 dark:bg-[#131823]/94 backdrop-blur-xl`}
    >
      {/* Window Title Bar: macOS controls left + Windows Minimize / Expand-Shrink / Close right */}
      <div
        onPointerDown={handlePointerDownHeader}
        onPointerMove={handlePointerMoveHeader}
        onPointerUp={handlePointerUpHeader}
        onDoubleClick={onToggleMaximize}
        className={`flex h-11 shrink-0 touch-none items-center justify-between border-b border-slate-200/80 dark:border-slate-800/80 px-3.5 select-none bg-slate-50/85 dark:bg-slate-900/70 ${
          isMax ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${win.title}`}
            title="Close"
            className="h-3 w-3 rounded-full bg-rose-400 hover:bg-rose-500 transition-colors cursor-pointer shrink-0"
          />
          <button
            type="button"
            onClick={onMinimize}
            aria-label={`Minimize ${win.title}`}
            title="Minimize"
            className="h-3 w-3 rounded-full bg-amber-400 hover:bg-amber-500 transition-colors cursor-pointer shrink-0"
          />
          <button
            type="button"
            onClick={onToggleMaximize}
            aria-label={isMax ? `Restore ${win.title} size` : `Maximize ${win.title}`}
            title={isMax ? 'Shrink back to original size' : 'Expand full screen'}
            className="h-3 w-3 rounded-full bg-emerald-400 hover:bg-emerald-500 transition-colors cursor-pointer shrink-0"
          />
          <span className="ml-2 font-display text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
            {win.title}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onMinimize}
            aria-label={`Minimize ${win.title}`}
            title="Minimize"
            className="flex h-6 w-6 items-center justify-center rounded text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white transition-colors cursor-pointer"
          >
            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onToggleMaximize}
            aria-label={isMax ? `Restore ${win.title} to original size` : `Expand ${win.title} full screen`}
            title={isMax ? 'Shrink to original size' : 'Full screen'}
            className="flex h-6 w-6 items-center justify-center rounded text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white transition-colors cursor-pointer"
          >
            {isMax ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${win.title}`}
            title="Close"
            className="flex h-6 w-6 items-center justify-center rounded text-slate-500 hover:bg-rose-500/15 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-500/20 dark:hover:text-rose-400 transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="fogi-scroll flex-1 overflow-y-auto overflow-x-hidden text-slate-800 dark:text-slate-100">
        {children}
      </div>

      {/* 8-Direction Outer Edge & Corner Resize Handles */}
      {!isMax &&
        resizeHandles.map((h) => (
          <div
            key={h.dir}
            onPointerDown={handleResizeDown(h.dir)}
            onPointerMove={handleResizeMove}
            onPointerUp={handleResizeUp}
            aria-hidden="true"
            className={`absolute z-20 touch-none ${h.className}`}
          />
        ))}
      {/* Subtle corner grip indicator */}
      {!isMax && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1 right-1 z-10 h-2.5 w-2.5 border-b-2 border-r-2 border-slate-400/60 dark:border-slate-500/60 rounded-br-sm"
        />
      )}
    </div>
  );
}
