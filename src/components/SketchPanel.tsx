import React, { useEffect, useRef, useState } from 'react';
import { Download, Eraser, Palette, Trash2 } from 'lucide-react';

const BRUSH_COLORS = ['#0F172A', '#2563EB', '#059669', '#D97706', '#E11D48', '#7C3AED'] as const;

export function SketchPanel() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const [color, setColor] = useState<string>('#2563EB');
  const [size, setSize] = useState(4);
  const [erasing, setErasing] = useState(false);

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  useEffect(() => {
    clearCanvas();
  }, []);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    drawingRef.current = true;
    const pt = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = erasing ? size * 3 : size;
    ctx.strokeStyle = erasing ? '#FFFFFF' : color;
    canvas.setPointerCapture(e.pointerId);
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pt = getPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const handleUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    canvasRef.current?.releasePointerCapture(e.pointerId);
  };

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fogi-sketch.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="flex h-full flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Palette className="h-4 w-4 text-pink-500" aria-hidden="true" />
          {BRUSH_COLORS.map((swatch) => (
            <button
              key={swatch}
              type="button"
              onClick={() => {
                setColor(swatch);
                setErasing(false);
              }}
              aria-label={`Select color ${swatch}`}
              style={{ backgroundColor: swatch }}
              className={`h-5 w-5 rounded-full cursor-pointer transition-transform ${
                !erasing && color === swatch ? 'scale-115 ring-2 ring-blue-500 ring-offset-1' : 'opacity-85 hover:opacity-100'
              }`}
            />
          ))}
          <button
            type="button"
            onClick={() => setErasing((v) => !v)}
            className={`ml-1 inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer ${
              erasing
                ? 'bg-slate-900 text-white dark:bg-blue-600'
                : 'border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Eraser className="h-3 w-3" aria-hidden="true" />
            <span>Eraser</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="range"
            min={2}
            max={16}
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            aria-label="Brush size"
            className="w-16 accent-blue-600 cursor-pointer"
          />
          <button
            type="button"
            onClick={clearCanvas}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Trash2 className="h-3 w-3" aria-hidden="true" />
            <span>Clear</span>
          </button>
          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-blue-500 cursor-pointer"
          >
            <Download className="h-3 w-3" aria-hidden="true" />
            <span>PNG</span>
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={640}
        height={360}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        className="w-full flex-1 rounded-xl border border-slate-200 bg-white touch-none cursor-crosshair dark:border-slate-700"
      />
    </div>
  );
}
