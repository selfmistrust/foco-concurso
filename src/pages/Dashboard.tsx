import { CalendarClock, CheckCircle2, Clock, Flame, Target, TrendingUp } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line,
} from 'recharts';
import { AppData, formatSeconds, todayISO } from '@/lib/types';
import {
  accuracyByDisciplina, disciplinaProgress, last7Days, overallAccuracy, overallEditalProgress,
  reviewBuckets, streakDays, todaySeconds, weekSeconds,
} from '@/lib/stats';
import { StatCard, ProgressBar, EmptyState } from '@/components/ui';
import { TimerWidget } from '@/components/TimerWidget';
import { ExamCountdown } from '@/components/ExamCountdown';

interface Props {
  data: AppData;
  onNavigate: (page: string) => void;
}

export function Dashboard({ data, onNavigate }: Props) {
  const acc = overallAccuracy(data);
  const streak = streakDays(data);
  const today = todaySeconds(data);
  const week = weekSeconds(data);
  const total = data.sessoes.reduce((a, s) => a + s.duracao_seg, 0);
  const chartData = last7Days(data);
  const accByDisc = accuracyByDisciplina(data);
  const buckets = reviewBuckets(data);
  const edital = overallEditalProgress(data);
  const todayIso = todayISO();

  const ciclosHoje = data.blocos
    .slice()
    .sort((a, b) => a.ordem - b.ordem)
    .slice(0, 4);

  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">{greet}! Vamos estudar?</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          {edital.total > 0
            ? `Progresso do edital: ${edital.pct}% (${edital.done}/${edital.total} tópicos)`
            : 'Cadastre seu primeiro edital para começar.'}
        </p>
        {edital.total > 0 && <ProgressBar pct={edital.pct} className="mt-2 max-w-md" />}
      </div>

      <ExamCountdown data={data} onNavigate={onNavigate} />

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard icon={<Clock className="w-5 h-5" />} label="Horas estudadas" value={formatSeconds(today)}
          sub={`Semana: ${formatSeconds(week)} · Total: ${formatSeconds(total)}`} accent="indigo" />
        <StatCard icon={<Target className="w-5 h-5" />} label="Taxa de acerto geral"
          value={acc.total > 0 ? `${acc.pct}%` : '—'}
          sub={acc.total > 0 ? `${acc.acertos}/${acc.total} questões` : 'Nenhuma bateria registrada'} accent={acc.pct >= 80 ? 'emerald' : acc.pct >= 60 ? 'amber' : 'rose'} />
        <StatCard icon={<CheckCircle2 className="w-5 h-5" />} label="Questões resolvidas" value={acc.total.toLocaleString('pt-BR')}
          sub={`${data.baterias.length} baterias registradas`} accent="sky" />
        <StatCard icon={<Flame className="w-5 h-5" />} label="Ofensiva de estudo" value={`${streak} ${streak === 1 ? 'dia' : 'dias'}`}
          sub={streak > 0 ? 'Continue assim!' : 'Estude hoje para iniciar'} accent="amber" />
      </div>

      {/* Timer */}
      <TimerWidget data={data} />

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="card p-5">
          <h3 className="font-semibold text-slate-800 dark:text-slate-100 mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-indigo-500" /> Horas nos últimos 7 dias
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-slate-200 dark:text-slate-800" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} stroke="currentColor" className="text-slate-400" />
                <YAxis tick={{ fontSize: 12 }} stroke="currentColor" className="text-slate-400" unit="h" />
                <Tooltip
                  formatter={(v) => [`${v}h`, 'Estudo']}
                  contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 13 }}
                />
                <Bar dataKey="hours" fill="#6366f1" radius={[6, 6, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="font-semibold text-slate-800 dark:text-slate-100 mb-4 flex items-center gap-2">
            <Target className="w-4 h-4 text-emerald-500" /> Acertos por disciplina (%)
          </h3>
          {accByDisc.length === 0 ? (
            <EmptyState icon={<Target className="w-6 h-6" />} title="Sem dados de questões ainda"
              description="Registre baterias de questões para ver seu desempenho por disciplina." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={accByDisc.map((r) => ({ nome: r.disciplina.nome, pct: r.pct }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-slate-200 dark:text-slate-800" />
                  <XAxis dataKey="nome" tick={{ fontSize: 11 }} stroke="currentColor" className="text-slate-400" />
                  <YAxis tick={{ fontSize: 12 }} stroke="currentColor" className="text-slate-400" domain={[0, 100]} unit="%" />
                  <Tooltip formatter={(v) => [`${v}%`, 'Aproveitamento']}
                    contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 13 }} />
                  <Line type="monotone" dataKey="pct" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4, fill: '#10b981' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Agenda do dia */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-indigo-500" /> Agenda de hoje
            </h3>
            <button onClick={() => onNavigate('ciclo')} className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline">
              Ver ciclo completo
            </button>
          </div>
          {ciclosHoje.length === 0 ? (
            <EmptyState icon={<CalendarClock className="w-6 h-6" />} title="Ciclo vazio"
              description="Configure seu ciclo de estudos para ver aqui o que estudar." />
          ) : (
            <ul className="space-y-2">
              {ciclosHoje.map((bloco, i) => {
                const d = data.disciplinas.find((x) => x.id === bloco.disciplina_id);
                const prog = d ? disciplinaProgress(data, d.id) : null;
                return (
                  <li key={bloco.id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <span className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0" style={{ backgroundColor: d?.cor ?? '#6366f1' }}>
                      {i + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">{d?.nome ?? 'Disciplina'}</p>
                      {prog && prog.total > 0 && (
                        <p className="text-xs text-slate-400">{prog.pct}% do edital concluído</p>
                      )}
                    </div>
                    <span className="badge bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400">
                      {bloco.horas}h
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-amber-500" /> Revisões de hoje
            </h3>
            <button onClick={() => onNavigate('revisoes')} className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline">
              Painel completo
            </button>
          </div>
          {buckets.today.length === 0 && buckets.late.length === 0 ? (
            <EmptyState icon={<CheckCircle2 className="w-6 h-6" />} title="Nada pendente para hoje"
              description="Você está em dia com as revisões espaçadas." />
          ) : (
            <ul className="space-y-2">
              {[...buckets.late, ...buckets.today].slice(0, 5).map((rev) => {
                const late = rev.data_programada < todayIso;
                const d = data.disciplinas.find((x) => x.id === rev.disciplina_id);
                return (
                  <li key={rev.id} className={`flex items-center gap-3 p-3 rounded-xl ${late ? 'bg-rose-50 dark:bg-rose-950/30' : 'bg-slate-50 dark:bg-slate-800/60'}`}>
                    {late && <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">{rev.descricao}</p>
                      <p className="text-xs text-slate-400">
                        {d?.nome ?? 'Geral'} · {late ? 'atrasada' : 'hoje'}
                      </p>
                    </div>
                    <span className={`badge ${late ? 'bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300' : 'bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300'}`}>
                      {late ? 'Atrasada' : 'Hoje'}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
