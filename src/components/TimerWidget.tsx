import { Play, Pause, Save, Timer, Coffee, Minimize2 } from 'lucide-react';
import { Select } from '@/components/ui';
import { useTimer } from '@/hooks/useTimer';
import { AppData, addDaysISO, formatClock, todayISO } from '@/lib/types';

export function TimerWidget({ data }: { data: AppData }) {
  const t = useTimer();

  const topicos = data.topicos.filter((x) => x.disciplina_id === t.disciplinaId);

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
          <div
            className={`w-28 h-28 rounded-full flex flex-col items-center justify-center border-4 transition-colors ${
              t.isBreak
                ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40'
                : t.running
                  ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800'
            }`}
          >
            {t.mode === 'pomodoro' && (
              <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                {t.isBreak ? <><Coffee className="w-3 h-3" /> Pausa</> : <><Timer className="w-3 h-3" /> Foco</>}
              </span>
            )}
            <span className={`text-2xl font-bold tabular-nums ${t.isBreak ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-100'}`}>
              {formatClock(t.displaySecs)}
            </span>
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
              Pomodoro 50/10
            </button>
          </div>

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
