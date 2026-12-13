import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Pause, Play, Save } from 'lucide-react';
import { useTimer } from '@/hooks/useTimer';
import { formatClock } from '@/lib/types';

const POS_KEY = 'fococoncurso:timer-pos';
const SIZE_KEY = 'fococoncurso:timer-size';
const MARGIN = 12; // px kept away from viewport edges
const MIN_W = 240;
const MIN_H = 48;
const MAX_W = 520;
const MAX_H = 260;
const DEFAULT_SIZE = { w: 320, h: 56 };

function loadInitialPos(): { x: number; y: number } | null {
  try {
    const raw = localStorage.getItem(POS_KEY);
    if (!raw) return null;
    const pos = JSON.parse(raw);
    if (typeof pos.x === 'number' && typeof pos.y === 'number') return pos;
  } catch { /* ignore */ }
  return null;
}

function loadInitialSize(): { w: number; h: number } {
  try {
    const raw = localStorage.getItem(SIZE_KEY);
    if (!raw) return DEFAULT_SIZE;
    const s = JSON.parse(raw);
    if (typeof s.w === 'number' && typeof s.h === 'number') {
      return {
        w: Math.min(MAX_W, Math.max(MIN_W, s.w)),
        h: Math.min(MAX_H, Math.max(MIN_H, s.h)),
      };
    }
  } catch { /* ignore */ }
  return DEFAULT_SIZE;
}

export function MiniTimer() {
  const t = useTimer();
  const [pos, setPos] = useState<{ x: number; y: number } | null>(loadInitialPos);
  const [size, setSize] = useState<{ w: number; h: number }>(loadInitialSize);
  const [dragging, setDragging] = useState(false);
  const [resizing, setResizing] = useState(false);
  const dragRef = useRef<{ offsetX: number; offsetY: number; moved: boolean } | null>(null);
  const resizeRef = useRef<{ startX: number; startY: number; startW: number; startH: number } | null>(null);
  const widgetRef = useRef<HTMLDivElement>(null);

  const visible = t.minimized && (t.running || t.elapsed > 0);

  const clamp = useCallback((x: number, y: number) => {
    const el = widgetRef.current;
    const w = el?.offsetWidth ?? 220;
    const h = el?.offsetHeight ?? 52;
    return {
      x: Math.min(Math.max(x, MARGIN), window.innerWidth - w - MARGIN),
      y: Math.min(Math.max(y, MARGIN), window.innerHeight - h - MARGIN),
    };
  }, []);

  // Default position: bottom-right (computed only when it first becomes visible)
  useEffect(() => {
    if (!visible || pos) return;
    setPos({
      x: window.innerWidth - (widgetRef.current?.offsetWidth ?? 220) - MARGIN,
      y: window.innerHeight - (widgetRef.current?.offsetHeight ?? 52) - MARGIN,
    });
  }, [visible, pos]);

  // Keep the widget inside the viewport on resize
  useEffect(() => {
    if (!visible) return;
    const onResize = () => {
      setPos((p) => (p ? clamp(p.x, p.y) : p));
      setSize((s) => ({
        w: Math.min(s.w, Math.max(MIN_W, window.innerWidth - MARGIN * 2)),
        h: Math.min(s.h, Math.max(MIN_H, window.innerHeight - MARGIN * 2)),
      }));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [visible, clamp]);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      d.moved = true;
      setPos(clamp(e.clientX - d.offsetX, e.clientY - d.offsetY));
    };
    const onUp = () => {
      setDragging(false);
      dragRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [dragging, clamp]);

  // Drag the bottom-right grip to resize the floating widget
  useEffect(() => {
    if (!resizing) return;
    const onMove = (e: PointerEvent) => {
      const r = resizeRef.current;
      if (!r) return;
      const maxW = Math.max(MIN_W, Math.min(MAX_W, window.innerWidth - MARGIN * 2));
      const maxH = Math.max(MIN_H, Math.min(MAX_H, window.innerHeight - MARGIN * 2));
      const w = Math.min(Math.max(r.startW + e.clientX - r.startX, MIN_W), maxW);
      const h = Math.min(Math.max(r.startH + e.clientY - r.startY, MIN_H), maxH);
      setSize({ w, h });
      // Slide the widget so it always stays fully inside the viewport.
      setPos((p) => (p ? {
        x: Math.min(p.x, Math.max(MARGIN, window.innerWidth - w - MARGIN)),
        y: Math.min(p.y, Math.max(MARGIN, window.innerHeight - h - MARGIN)),
      } : p));
    };
    const onUp = () => {
      setResizing(false);
      resizeRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [resizing]);

  // Persist last position and size
  useEffect(() => {
    if (pos) {
      try { localStorage.setItem(POS_KEY, JSON.stringify(pos)); } catch { /* ignore */ }
    }
  }, [pos]);

  useEffect(() => {
    try { localStorage.setItem(SIZE_KEY, JSON.stringify(size)); } catch { /* ignore */ }
  }, [size]);

  if (!visible || !pos) return null;

  const startDrag = (e: React.PointerEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    dragRef.current = { offsetX: e.clientX - rect.left, offsetY: e.clientY - rect.top, moved: false };
    setDragging(true);
  };

  const startResize = (e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    resizeRef.current = { startX: e.clientX, startY: e.clientY, startW: size.w, startH: size.h };
    setResizing(true);
  };

  return (
    <div
      ref={widgetRef}
      onPointerDown={startDrag}
      style={{
        left: pos.x,
        top: pos.y,
        width: size.w,
        height: size.h,
        cursor: dragging ? 'grabbing' : resizing ? 'nwse-resize' : 'grab',
      }}
      className={`fixed z-50 flex items-center gap-3 rounded-2xl border shadow-lg px-4 py-3 backdrop-blur select-none touch-none overflow-hidden ${
        dragging || resizing ? 'transition-none' : 'transition-colors'
      } ${
        t.isBreak
          ? 'bg-emerald-600/95 border-emerald-500 text-white'
          : 'bg-indigo-600/95 border-indigo-500 text-white'
      }`}
    >
      <span className="text-sm font-semibold tabular-nums pointer-events-none">{formatClock(t.displaySecs)}</span>
      {size.w >= 300 && (
        <span className="text-[11px] uppercase tracking-wide opacity-80 pointer-events-none">
          {t.mode === 'pomodoro' ? (t.isBreak ? (t.isLongBreak ? 'Pausa longa' : 'Pausa') : 'Foco') : 'Livre'}
        </span>
      )}
      <span className="w-px h-5 bg-white/30 pointer-events-none" />
      <button
        onPointerDown={(e) => e.stopPropagation()}
        onClick={t.toggleRunning}
        className="p-1.5 rounded-lg hover:bg-white/20 transition-colors"
        title={t.running ? 'Pausar' : 'Retomar'}
      >
        {t.running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
      </button>
      <button
        onPointerDown={(e) => e.stopPropagation()}
        onClick={t.saveSession}
        className="p-1.5 rounded-lg hover:bg-white/20 transition-colors"
        title="Salvar sessão"
        disabled={t.elapsed === 0}
      >
        <Save className="w-4 h-4" />
      </button>
      <button
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => t.setMinimized(false)}
        className="p-1.5 rounded-lg hover:bg-white/20 transition-colors"
        title="Expandir (abre o Modo Foco completo)"
      >
        <Maximize2 className="w-4 h-4" />
      </button>
      <span
        onPointerDown={startResize}
        title="Redimensionar"
        className="absolute bottom-0 right-0 w-4 h-4 flex items-end justify-end p-0.5 cursor-nwse-resize text-white/40 hover:text-white/80 touch-none"
      >
        <svg viewBox="0 0 10 10" className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <path d="M9 1L1 9M9 5L5 9" />
        </svg>
      </span>
    </div>
  );
}
