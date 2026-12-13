import { createContext, useContext, useEffect, useRef, useState, ReactNode, useCallback } from 'react';
import { SessaoEstudo, formatClock, todayISO, uid } from '@/lib/types';

export type TimerMode = 'livre' | 'pomodoro';
type Phase = 'focus' | 'break';

export interface PomodoroConfig {
  focusMin: number;
  shortBreakMin: number;
  longBreakMin: number;
  cyclesBeforeLongBreak: number;
  sound: boolean;
}

interface TimerState {
  mode: TimerMode;
  running: boolean;
  elapsed: number;
  phase: Phase;
  disciplinaId: string;
  topicoId: string;
  minimized: boolean;
  savedMsg: string;
  displaySecs: number;
  isBreak: boolean;
  isLongBreak: boolean;
  pomodoro: PomodoroConfig;
  cyclesToday: number;
  setMode: (m: TimerMode) => void;
  toggleRunning: () => void;
  setDisciplinaId: (v: string) => void;
  setTopicoId: (v: string) => void;
  setMinimized: (v: boolean) => void;
  setPomodoro: (patch: Partial<PomodoroConfig>) => void;
  discard: () => void;
  saveSession: () => void;
}

const TimerContext = createContext<TimerState | null>(null);

const POMODORO_KEY = 'fococoncurso:pomodoro';
const POMODORO_CYCLES_KEY = 'fococoncurso:pomodoro-ciclos';

const DEFAULT_POMODORO: PomodoroConfig = {
  focusMin: 50,
  shortBreakMin: 10,
  longBreakMin: 20,
  cyclesBeforeLongBreak: 4,
  sound: true,
};

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

function loadPomodoro(): PomodoroConfig {
  try {
    const raw = localStorage.getItem(POMODORO_KEY);
    if (!raw) return DEFAULT_POMODORO;
    const p = JSON.parse(raw) as Partial<PomodoroConfig>;
    return {
      focusMin: clampInt(p.focusMin, DEFAULT_POMODORO.focusMin, 1, 180),
      shortBreakMin: clampInt(p.shortBreakMin, DEFAULT_POMODORO.shortBreakMin, 1, 60),
      longBreakMin: clampInt(p.longBreakMin, DEFAULT_POMODORO.longBreakMin, 1, 120),
      cyclesBeforeLongBreak: clampInt(p.cyclesBeforeLongBreak, DEFAULT_POMODORO.cyclesBeforeLongBreak, 1, 12),
      sound: typeof p.sound === 'boolean' ? p.sound : true,
    };
  } catch {
    return DEFAULT_POMODORO;
  }
}

function loadCycles(): { date: string; count: number } {
  try {
    const raw = localStorage.getItem(POMODORO_CYCLES_KEY);
    if (!raw) return { date: todayISO(), count: 0 };
    const p = JSON.parse(raw) as { date?: string; count?: number };
    return {
      date: typeof p.date === 'string' ? p.date : todayISO(),
      count: Math.max(0, Math.round(Number(p.count) || 0)),
    };
  } catch {
    return { date: todayISO(), count: 0 };
  }
}

// Short synthesized chime so no audio asset is needed.
let alertCtx: AudioContext | null = null;
function playAlert() {
  try {
    alertCtx = alertCtx ?? new AudioContext();
    if (alertCtx.state === 'suspended') void alertCtx.resume();
    const ctx = alertCtx;
    const start = ctx.currentTime;
    [0, 0.22, 0.44].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 880 + i * 160;
      gain.gain.setValueAtTime(0.0001, start + offset);
      gain.gain.exponentialRampToValueAtTime(0.2, start + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start + offset);
      osc.stop(start + offset + 0.2);
    });
  } catch {
    /* audio unavailable: silently skip the alert */
  }
}

export function TimerProvider({ onSave, children }: {
  data: { disciplinas: { id: string; nome: string }[] };
  onSave: (s: SessaoEstudo) => void;
  children: ReactNode;
}) {
  const [mode, setModeRaw] = useState<TimerMode>('livre');
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [phase, setPhase] = useState<Phase>('focus');
  const [isLongBreak, setIsLongBreak] = useState(false);
  const [disciplinaId, setDisciplinaIdRaw] = useState('');
  const [topicoId, setTopicoId] = useState('');
  const [minimized, setMinimized] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [pomodoro, setPomodoroState] = useState<PomodoroConfig>(loadPomodoro);
  const [cycles, setCycles] = useState(loadCycles);
  const cyclesToday = cycles.date === todayISO() ? cycles.count : 0;
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Latest values for the interval callback without re-creating the interval
  const stateRef = useRef({ mode, running, elapsed, phase, disciplinaId, topicoId });
  stateRef.current = { mode, running, elapsed, phase, disciplinaId, topicoId };

  useEffect(() => {
    try {
      localStorage.setItem(POMODORO_KEY, JSON.stringify(pomodoro));
    } catch { /* storage unavailable */ }
  }, [pomodoro]);

  useEffect(() => {
    try {
      localStorage.setItem(POMODORO_CYCLES_KEY, JSON.stringify(cycles));
    } catch { /* storage unavailable */ }
  }, [cycles]);

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setElapsed((e) => e + 1);
      }, 1000);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [running]);

  // Persist onSave in a ref to avoid re-triggering effects
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;

  const saveSession = useCallback((secs: number, modo: 'livre' | 'pomodoro') => {
    if (secs < 30) {
      setSavedMsg('Sessão muito curta para salvar (mínimo 30s).');
      setTimeout(() => setSavedMsg(''), 2500);
      return;
    }
    const { disciplinaId: disc, topicoId: top } = stateRef.current;
    onSaveRef.current({
      id: uid(),
      disciplina_id: disc || null,
      topico_id: top || null,
      duracao_seg: secs,
      modo,
      data: todayISO(),
    });
    setSavedMsg(`Sessão de ${formatClock(secs)} salva com sucesso!`);
    setTimeout(() => setSavedMsg(''), 3000);
  }, []);

  // Pomodoro auto phase-switch (focus -> break -> focus...)
  const phaseLimit = mode === 'pomodoro'
    ? phase === 'focus'
      ? pomodoro.focusMin * 60
      : (isLongBreak ? pomodoro.longBreakMin : pomodoro.shortBreakMin) * 60
    : Infinity;
  useEffect(() => {
    if (mode !== 'pomodoro' || !running || elapsed < phaseLimit) return;
    if (pomodoro.sound) playAlert();
    if (phase === 'focus') {
      saveSession(elapsed, 'pomodoro');
      const next = cyclesToday + 1;
      setCycles({ date: todayISO(), count: next });
      setIsLongBreak(next % pomodoro.cyclesBeforeLongBreak === 0);
      setPhase('break');
    } else {
      setPhase('focus');
    }
    setElapsed(0);
  }, [elapsed, mode, running, phase, phaseLimit, saveSession, pomodoro.sound, pomodoro.cyclesBeforeLongBreak, cyclesToday]);

  const value: TimerState = {
    mode,
    running,
    elapsed,
    phase,
    disciplinaId,
    topicoId,
    minimized,
    savedMsg,
    displaySecs: mode === 'pomodoro' ? Math.max(0, phaseLimit - elapsed) : elapsed,
    isBreak: mode === 'pomodoro' && phase === 'break',
    isLongBreak: mode === 'pomodoro' && phase === 'break' && isLongBreak,
    pomodoro,
    cyclesToday,
    setMode: (m) => {
      setModeRaw(m);
      setElapsed(0);
      setPhase('focus');
      setIsLongBreak(false);
      setRunning(false);
    },
    toggleRunning: () => setRunning((r) => !r),
    setDisciplinaId: (v) => {
      setDisciplinaIdRaw(v);
      setTopicoId('');
    },
    setTopicoId,
    setMinimized,
    setPomodoro: (patch) => setPomodoroState((prev) => {
      const next = { ...prev, ...patch };
      return {
        focusMin: clampInt(next.focusMin, prev.focusMin, 1, 180),
        shortBreakMin: clampInt(next.shortBreakMin, prev.shortBreakMin, 1, 60),
        longBreakMin: clampInt(next.longBreakMin, prev.longBreakMin, 1, 120),
        cyclesBeforeLongBreak: clampInt(next.cyclesBeforeLongBreak, prev.cyclesBeforeLongBreak, 1, 12),
        sound: next.sound,
      };
    }),
    discard: () => {
      setRunning(false);
      setElapsed(0);
      setPhase('focus');
      setIsLongBreak(false);
    },
    saveSession: () => {
      saveSession(stateRef.current.elapsed, stateRef.current.mode);
      setRunning(false);
      setElapsed(0);
      setPhase('focus');
      setIsLongBreak(false);
    },
  };

  return <TimerContext.Provider value={value}>{children}</TimerContext.Provider>;
}

const DEFAULT_TIMER: TimerState = {
  mode: 'livre',
  running: false,
  elapsed: 0,
  phase: 'focus',
  disciplinaId: '',
  topicoId: '',
  minimized: false,
  savedMsg: '',
  displaySecs: 0,
  isBreak: false,
  isLongBreak: false,
  pomodoro: DEFAULT_POMODORO,
  cyclesToday: 0,
  setMode: () => {},
  toggleRunning: () => {},
  setDisciplinaId: () => {},
  setTopicoId: () => {},
  setMinimized: () => {},
  setPomodoro: () => {},
  discard: () => {},
  saveSession: () => {},
};

export function useTimer(): TimerState {
  return useContext(TimerContext) ?? DEFAULT_TIMER;
}
