import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Pause, Play, Save } from 'lucide-react';
import { useTimer } from '@/hooks/useTimer';
import { formatClock } from '@/lib/types';

const POS_KEY = 'fococoncurso:timer-pos';
const MARGIN = 12; // px kept away from viewport edges

function loadInitialPos(): { x: number; y: number } | null {
  try {
    const raw = localStorage.getItem(POS_KEY);
    if (!raw) return null;
    const pos = JSON.parse(raw);
    if (typeof pos.x === 'number' && typeof pos.y === 'number') return pos;
  } catch { /* ignore */ }
  return null;
}

export function MiniTimer() {
  const t = useTimer();
  const [pos, setPos] = useState<{ x: number; y: number } | null>(loadInitialPos);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ offsetX: number; offsetY: number; moved: boolean } | null>(null);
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
    const onResize = () => setPos((p) => (p ? clamp(p.x, p.y) : p));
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

  // Persist last position
  useEffect(() => {
    if (pos) {
      try { localStorage.setItem(POS_KEY, JSON.stringify(pos)); } catch { /* ignore */ }
    }
  }, [pos]);

  if (!visible || !pos) return null;

  const startDrag = (e: React.PointerEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    dragRef.current = { offsetX: e.clientX - rect.left, offsetY: e.clientY - rect.top, moved: false };
    setDragging(true);
  };

  return (
    <div
      ref={widgetRef}
      onPointerDown={startDrag}
      style={{ left: pos.x, top: pos.y, cursor: dragging ? 'grabbing' : 'grab' }}
      className={`fixed z-50 flex items-center gap-3 rounded-2xl border shadow-lg px-4 py-3 backdrop-blur select-none touch-none ${
        dragging ? 'transition-none' : 'transition-colors'
      } ${
        t.isBreak
          ? 'bg-emerald-600/95 border-emerald-500 text-white'
          : 'bg-indigo-600/95 border-indigo-500 text-white'
      }`}
    >
      <span className="text-sm font-semibold tabular-nums pointer-events-none">{formatClock(t.displaySecs)}</span>
      <span className="text-[11px] uppercase tracking-wide opacity-80 hidden sm:inline pointer-events-none">
        {t.mode === 'pomodoro' ? (t.isBreak ? 'Pausa' : 'Foco') : 'Livre'}
      </span>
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
    </div>
  );
}
