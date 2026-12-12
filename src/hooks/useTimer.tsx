import { createContext, useContext, useEffect, useRef, useState, ReactNode, useCallback } from 'react';
import { SessaoEstudo, formatClock, todayISO, uid } from '@/lib/types';

export type TimerMode = 'livre' | 'pomodoro';
type Phase = 'focus' | 'break';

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
  setMode: (m: TimerMode) => void;
  toggleRunning: () => void;
  setDisciplinaId: (v: string) => void;
  setTopicoId: (v: string) => void;
  setMinimized: (v: boolean) => void;
  discard: () => void;
  saveSession: () => void;
}

const TimerContext = createContext<TimerState | null>(null);

const POMODORO_FOCUS = 50 * 60;
const POMODORO_BREAK = 10 * 60;

export function TimerProvider({ data, onSave, children }: {
  data: { disciplinas: { id: string; nome: string }[] };
  onSave: (s: SessaoEstudo) => void;
  children: ReactNode;
}) {
  const [mode, setModeRaw] = useState<TimerMode>('livre');
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [phase, setPhase] = useState<Phase>('focus');
  const [disciplinaId, setDisciplinaIdRaw] = useState('');
  const [topicoId, setTopicoId] = useState('');
  const [minimized, setMinimized] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Latest values for the interval callback without re-creating the interval
  const stateRef = useRef({ mode, running, elapsed, phase, disciplinaId, topicoId });
  stateRef.current = { mode, running, elapsed, phase, disciplinaId, topicoId };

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

  // Pomodoro auto phase-switch
  const phaseLimit = mode === 'pomodoro' ? (phase === 'focus' ? POMODORO_FOCUS : POMODORO_BREAK) : Infinity;
  useEffect(() => {
    if (mode !== 'pomodoro' || !running) return;
    if (elapsed >= phaseLimit) {
      if (phase === 'focus') {
        setPhase('break');
        setElapsed(0);
        saveSession(elapsed, 'pomodoro');
      } else {
        setPhase('focus');
        setElapsed(0);
      }
    }
  }, [elapsed, mode, running, phase, phaseLimit, saveSession]);

  const value: TimerState = {
    mode,
    running,
    elapsed,
    phase,
    disciplinaId,
    topicoId,
    minimized,
    savedMsg,
    displaySecs: mode === 'pomodoro' && running ? Math.max(0, phaseLimit - elapsed) : elapsed,
    isBreak: mode === 'pomodoro' && phase === 'break',
    setMode: (m) => {
      setModeRaw(m);
      setElapsed(0);
      setPhase('focus');
      setRunning(false);
    },
    toggleRunning: () => setRunning((r) => !r),
    setDisciplinaId: (v) => {
      setDisciplinaIdRaw(v);
      setTopicoId('');
    },
    setTopicoId,
    setMinimized,
    discard: () => {
      setRunning(false);
      setElapsed(0);
      setPhase('focus');
    },
    saveSession: () => {
      saveSession(stateRef.current.elapsed, stateRef.current.mode);
      setRunning(false);
      setElapsed(0);
      setPhase('focus');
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
  setMode: () => {},
  toggleRunning: () => {},
  setDisciplinaId: () => {},
  setTopicoId: () => {},
  setMinimized: () => {},
  discard: () => {},
  saveSession: () => {},
};

export function useTimer(): TimerState {
  return useContext(TimerContext) ?? DEFAULT_TIMER;
}
