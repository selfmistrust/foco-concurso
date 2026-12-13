import { Play, Pause, Save, Timer, Coffee, Minimize2, Settings2, Volume2, VolumeX } from 'lucide-react';
import { Select } from '@/components/ui';
import { useTimer } from '@/hooks/useTimer';
import { AppData, addDaysISO, formatClock, todayISO } from '@/lib/types';

const RING_RADIUS = 54;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function TimerWidget({ data }: { data: AppData }) {
  const t = useTimer();

  const topicos = data.topicos.filter((x) => x.disciplina_id === t.disciplinaId);

  // Ring progress: fills across the pomodoro phase, or once per minute in free mode.
  const phaseMinutes = t.mode === 'pomodoro'
    ? (t.isBreak ? (t.isLongBreak ? t.pomodoro.longBreakMin : t.pomodoro.shortBreakMin) : t.pomodoro.focusMin)
    : 0;
  const progressTotal = t.mode === 'pomodoro' ? phaseMinutes * 60 : 60;
  const progressElapsed = t.mode === 'pomodoro' ? t.elapsed : t.elapsed % 60;
  const progress = Math.min(1, Math.max(0, progressTotal > 0 ? progressElapsed / progressTotal : 0));

  const active = t.running || t.elapsed > 0;
  const ringTone = t.isBreak
    ? 'stroke-emerald-500'
    : active
      ? 'stroke-indigo-500'
      : 'stroke-slate-300 dark:stroke-slate-700';
  const clockTone = t.isBreak ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-100';
  const labelTone = t.isBreak ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400';

  return (
    <div className="card p-6">
      <div className="flex items-start justify-between gap-3 mb-4">
        <p className="text-xs font-medium text-slate-400 dark:text-slate-500 uppercase tracking-wide">
          O cronômetro continua rodando mesmo se você minimizar ou trocar de página.
        </p>
        {(t.running || t.elapsed > 0) && (
          <button onClick={() => t.setMinimized(true)}
            className="btn-secondary text-xs shrink-0" title="Minimizar e flutuar sobre as páginas">
            <Minimize2 className="w-4 h-4" /> Minimizar
          </button>
        )}
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center gap-6">
        {/* Clock */}
        <div className="flex items-center gap-5">
          <div className="relative w-40 h-40 shrink-0">
            <div className={`absolute inset-4 rounded-full blur-2xl transition-colors ${
              t.isBreak ? 'bg-emerald-500/15' : t.running ? 'bg-indigo-500/15' : 'bg-transparent'
            }`} />
            <svg viewBox="0 0 120 120" className="relative w-full h-full -rotate-90" role="img"
              aria-label={`Cronômetro: ${formatClock(t.displaySecs)}`}>
              <circle cx="60" cy="60" r={RING_RADIUS} fill="none" strokeWidth="7"
                className="stroke-slate-200 dark:stroke-slate-800" />
              <circle cx="60" cy="60" r={RING_RADIUS} fill="none" strokeWidth="7" strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={RING_CIRCUMFERENCE * (1 - progress)}
                className={`${ringTone} transition-[stroke-dashoffset] duration-1000 ease-linear`} />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-3 text-center">
              <span className={`text-[10px] uppercase tracking-wider font-semibold flex items-center gap-1 ${labelTone}`}>
                {t.mode === 'pomodoro'
                  ? (t.isBreak
                      ? <><Coffee className="w-3 h-3" /> {t.isLongBreak ? 'Pausa longa' : 'Pausa'}</>
                      : <><Timer className="w-3 h-3" /> Foco</>)
                  : <><Timer className="w-3 h-3" /> Livre</>}
              </span>
              <span className={`text-2xl font-bold tabular-nums leading-none ${clockTone}`}>
                {formatClock(t.displaySecs)}
              </span>
              {t.mode === 'pomodoro' && (
                <span className="text-[10px] text-slate-400 dark:text-slate-500">{phaseMinutes} min</span>
              )}
            </div>
          </div>
        </div>

        {/* Controls + context */}
        <div className="flex-1 space-y-3">
          <div className="flex gap-2">
            <button
              onClick={() => t.setMode('livre')}
              className={`px-3 py-1.5 text-sm rounded-lg font-medium transition-colors ${t.mode === 'livre' ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'}`}
            >
              Cronômetro livre
            </button>
            <button
              onClick={() => t.setMode('pomodoro')}
              className={`px-3 py-1.5 text-sm rounded-lg font-medium transition-colors ${t.mode === 'pomodoro' ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'}`}
            >
              Pomodoro
            </button>
          </div>

          {t.mode === 'pomodoro' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-400 dark:text-slate-500 uppercase tracking-wide flex items-center gap-1.5">
                  <Settings2 className="w-3.5 h-3.5" /> Ajustes do Pomodoro
                </p>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1" title={`${t.cyclesToday % t.pomodoro.cyclesBeforeLongBreak} de ${t.pomodoro.cyclesBeforeLongBreak} até a pausa longa`}>
                    {Array.from({ length: t.pomodoro.cyclesBeforeLongBreak }).map((_, i) => (
                      <span key={i} className={`w-2 h-2 rounded-full ${i < t.cyclesToday % t.pomodoro.cyclesBeforeLongBreak ? 'bg-indigo-500' : 'bg-slate-200 dark:bg-slate-700'}`} />
                    ))}
                  </div>
                  <span className="badge bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400">
                    {t.cyclesToday} {t.cyclesToday === 1 ? 'ciclo' : 'ciclos'} hoje
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <label className="block">
                  <span className="label">Foco (min)</span>
                  <input type="number" min={1} max={180} className="input" value={t.pomodoro.focusMin}
                    onChange={(e) => t.setPomodoro({ focusMin: Number(e.target.value) || 1 })} />
                </label>
                <label className="block">
                  <span className="label">Pausa curta (min)</span>
                  <input type="number" min={1} max={60} className="input" value={t.pomodoro.shortBreakMin}
                    onChange={(e) => t.setPomodoro({ shortBreakMin: Number(e.target.value) || 1 })} />
                </label>
                <label className="block">
                  <span className="label">Pausa longa (min)</span>
                  <input type="number" min={1} max={120} className="input" value={t.pomodoro.longBreakMin}
                    onChange={(e) => t.setPomodoro({ longBreakMin: Number(e.target.value) || 1 })} />
                </label>
                <label className="block">
                  <span className="label">Ciclos até pausa longa</span>
                  <input type="number" min={1} max={12} className="input" value={t.pomodoro.cyclesBeforeLongBreak}
                    onChange={(e) => t.setPomodoro({ cyclesBeforeLongBreak: Number(e.target.value) || 1 })} />
                </label>
              </div>
              <button onClick={() => t.setPomodoro({ sound: !t.pomodoro.sound })}
                className={`btn-secondary w-full text-xs ${t.pomodoro.sound ? '' : 'opacity-70'}`}>
                {t.pomodoro.sound ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                Alerta sonoro {t.pomodoro.sound ? 'ligado' : 'desligado'}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select value={t.disciplinaId} onChange={(e) => t.setDisciplinaId(e.target.value)}>
              <option value="">Matéria (opcional)</option>
              {data.disciplinas.map((d) => (
                <option key={d.id} value={d.id}>{d.nome}</option>
              ))}
            </Select>
            <Select value={t.topicoId} onChange={(e) => t.setTopicoId(e.target.value)} disabled={!t.disciplinaId}>
              <option value="">Tópico (opcional)</option>
              {topicos.map((x) => (
                <option key={x.id} value={x.id}>{x.nome}</option>
              ))}
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button onClick={t.toggleRunning} className={t.running ? 'btn-secondary' : 'btn-primary'}>
              {t.running ? <><Pause className="w-4 h-4" /> Pausar</> : <><Play className="w-4 h-4" /> {t.elapsed > 0 ? 'Retomar' : 'Iniciar'}</>}
            </button>
            <button onClick={t.saveSession} disabled={t.elapsed === 0} className="btn-secondary">
              <Save className="w-4 h-4" /> Salvar Sessão
            </button>
            {t.elapsed > 0 && (
              <button onClick={t.discard}
                className="btn-secondary text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900">
                Descartar
              </button>
            )}
          </div>
          {t.savedMsg && <p className="text-sm text-emerald-600 dark:text-emerald-400 font-medium">{t.savedMsg}</p>}
        </div>
      </div>

      {/* Recent sessions */}
      {data.sessoes.length > 0 && (
        <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-400 dark:text-slate-500 uppercase tracking-wide mb-2">Últimas sessões</p>
          <div className="flex flex-wrap gap-2">
            {data.sessoes
              .slice()
              .sort((a, b) => (a.data === b.data ? 0 : a.data < b.data ? 1 : -1))
              .slice(0, 5)
              .map((s) => {
                const d = data.disciplinas.find((x) => x.id === s.disciplina_id);
                return (
                  <span key={s.id} className="badge bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {d ? d.nome : 'Geral'} · {formatClock(s.duracao_seg)} · {addDaysISO(0, s.data) === todayISO() ? 'hoje' : s.data.slice(5)}
                  </span>
                );
              })}
          </div>
        </div>
      )}
    </div>
  );
}
