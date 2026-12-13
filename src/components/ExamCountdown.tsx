import { BookOpenCheck, CalendarClock, Target, TimerReset } from 'lucide-react';
import { AppData, formatDateBR } from '@/lib/types';
import { BASE_REVIEW_INTERVALS, nextExam, reviewIntervals } from '@/lib/reviews';
import { overallEditalProgress } from '@/lib/stats';

interface Props {
  data: AppData;
  onNavigate: (page: string) => void;
}

const fmt = (n: number) => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(n);

export function ExamCountdown({ data, onNavigate }: Props) {
  const exam = nextExam(data);
  const edital = overallEditalProgress(data);
  const pendentes = data.revisoes.filter((r) => !r.concluida).length;
  const intervals = reviewIntervals(data);
  const compressed = intervals.join('-') !== BASE_REVIEW_INTERVALS.join('-');

  if (!exam) {
    return (
      <div className="card p-5 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 shrink-0">
          <CalendarClock className="w-5 h-5" />
        </div>
        <div className="flex-1">
          <h3 className="font-semibold text-slate-800 dark:text-slate-100">Contagem para a prova</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Cadastre a data da prova no edital para ver os dias restantes e o ritmo necessário.
          </p>
        </div>
        <button onClick={() => onNavigate('edital')} className="btn-secondary shrink-0">
          Cadastrar data
        </button>
      </div>
    );
  }

  const { concurso, dias } = exam;
  const restantes = Math.max(0, edital.total - edital.done);
  const pace = (n: number) => (dias > 0 ? `${fmt(n / dias)}/dia` : 'hoje');
  const bigTone =
    dias <= 7 ? 'text-rose-600 dark:text-rose-400'
      : dias <= 30 ? 'text-amber-600 dark:text-amber-400'
        : 'text-indigo-600 dark:text-indigo-400';
  const iconTone =
    dias <= 7 ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400'
      : dias <= 30 ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400'
        : 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400';

  return (
    <div className="card p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className={`p-2.5 rounded-xl shrink-0 ${iconTone}`}>
          <CalendarClock className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
            Contagem para a prova
          </p>
          <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">{concurso.nome}</p>
          <p className="text-sm text-slate-500 dark:text-slate-400 truncate">
            {concurso.orgao || 'Órgão não informado'} · {concurso.data_prova ? formatDateBR(concurso.data_prova) : ''}
          </p>
        </div>
        <div className="sm:text-right shrink-0">
          <p className={`text-4xl font-bold leading-none tabular-nums ${bigTone}`}>{dias}</p>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
            {dias === 1 ? 'dia para a prova' : 'dias para a prova'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
          <p className="text-xs text-slate-400 dark:text-slate-500 flex items-center gap-1">
            <BookOpenCheck className="w-3.5 h-3.5" /> Tópicos restantes
          </p>
          <p className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
            {restantes} <span className="text-xs font-normal text-slate-400">· ~{pace(restantes)}</span>
          </p>
        </div>
        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
          <p className="text-xs text-slate-400 dark:text-slate-500 flex items-center gap-1">
            <TimerReset className="w-3.5 h-3.5" /> Revisões pendentes
          </p>
          <p className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
            {pendentes} <span className="text-xs font-normal text-slate-400">· ~{pace(pendentes)}</span>
          </p>
        </div>
        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
          <p className="text-xs text-slate-400 dark:text-slate-500 flex items-center gap-1">
            <Target className="w-3.5 h-3.5" /> Ciclo de revisão
          </p>
          <p className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
            {intervals.join(' / ')} dias
            {compressed && <span className="badge ml-1.5 bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 text-[10px]">ajustado</span>}
          </p>
        </div>
      </div>
    </div>
  );
}
