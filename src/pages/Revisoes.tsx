import { useState } from 'react';
import { AlertCircle, CalendarDays, CheckCircle2, Clock, Plus } from 'lucide-react';
import { AppData, Revisao, formatDateBR, todayISO, uid } from '@/lib/types';
import { reviewBuckets } from '@/lib/stats';
import { Modal, Select } from '@/components/ui';
import { EvocationTrainer } from '@/components/EvocationTrainer';

interface Props {
  data: AppData;
  update: (fn: (prev: AppData) => AppData) => void;
}

export function Revisoes({ data, update }: Props) {
  const [showAdd, setShowAdd] = useState(false);
  const [descricao, setDescricao] = useState('');
  const [disciplinaId, setDisciplinaId] = useState('');
  const [dataProgramada, setDataProgramada] = useState(todayISO());

  const buckets = reviewBuckets(data);

  function marcarRevisado(id: string) {
    update((prev) => ({
      ...prev,
      revisoes: prev.revisoes.map((r) => (r.id === id ? { ...r, concluida: true, concluida_em: todayISO() } : r)),
    }));
  }

  function addManual() {
    if (!descricao.trim()) return;
    const nova: Revisao = {
      id: uid(), disciplina_id: disciplinaId || null, topico_id: null,
      descricao: descricao.trim(), tipo: 'manual',
      data_programada: dataProgramada || todayISO(), concluida: false, concluida_em: null,
    };
    update((prev) => ({ ...prev, revisoes: [...prev.revisoes, nova] }));
    setDescricao(''); setDisciplinaId(''); setDataProgramada(todayISO()); setShowAdd(false);
  }

  const recentes = data.revisoes
    .filter((r) => r.concluida)
    .sort((a, b) => (b.concluida_em ?? '').localeCompare(a.concluida_em ?? ''))
    .slice(0, 6);

  const section = (title: string, icon: React.ReactNode, items: Revisao[], tone: 'rose' | 'amber' | 'sky', emptyMsg: string) => (
    <div className="card p-5">
      <h3 className="font-semibold text-slate-800 dark:text-slate-100 mb-4 flex items-center gap-2">{icon} {title}
        <span className="badge bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">{items.length}</span>
      </h3>
      {items.length === 0 ? (
        <p className="text-sm text-slate-400 dark:text-slate-500">{emptyMsg}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((rev) => {
            const d = data.disciplinas.find((x) => x.id === rev.disciplina_id);
            return (
              <li key={rev.id}
                className={`flex flex-col sm:flex-row sm:items-center gap-2 p-3 rounded-xl transition-colors ${
                  tone === 'rose' ? 'bg-rose-50 dark:bg-rose-950/30'
                    : tone === 'amber' ? 'bg-amber-50 dark:bg-amber-950/30'
                    : 'bg-slate-50 dark:bg-slate-800/60'
                }`}>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{rev.descricao}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {d?.nome ?? 'Geral'} · programada para {formatDateBR(rev.data_programada)}
                    {rev.tipo !== 'manual' && ` · ${rev.tipo === 'evocacao' ? 'evocação' : `ciclo ${rev.tipo}`}`}
                  </p>
                </div>
                <button onClick={() => marcarRevisado(rev.id)}
                  className="btn-secondary text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900 text-xs shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Revisado
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Revisões Espaçadas</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Ciclos de 25 e 50 dias (comprimidos conforme o prazo da prova), agendados ao fim de cada bloco de estudo.
          </p>
        </div>
        <button onClick={() => setShowAdd(true)} className="btn-primary"><Plus className="w-4 h-4" /> Revisão manual</button>
      </div>

      <EvocationTrainer data={data} update={update} />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {section('Atrasadas', <AlertCircle className="w-4 h-4 text-rose-500" />, buckets.late, 'rose',
          'Nenhuma revisão atrasada. Excelente!')}
        {section('Vencem hoje', <Clock className="w-4 h-4 text-amber-500" />, buckets.today, 'amber',
          'Nada vence hoje.')}
        {section('Próximos dias', <CalendarDays className="w-4 h-4 text-sky-500" />, buckets.upcoming.slice(0, 8), 'sky',
          'Nenhuma revisão futura agendada.')}
        <div className="card p-5">
          <h3 className="font-semibold text-slate-800 dark:text-slate-100 mb-4 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Concluídas recentemente
          </h3>
          {recentes.length === 0 ? (
            <p className="text-sm text-slate-400 dark:text-slate-500">Nenhuma revisão concluída ainda.</p>
          ) : (
            <ul className="space-y-2">
              {recentes.map((rev) => (
                <li key={rev.id} className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <p className="flex-1 text-sm text-slate-600 dark:text-slate-300 truncate">{rev.descricao}</p>
                  {rev.concluida_em && <span className="text-xs text-slate-400 shrink-0">{formatDateBR(rev.concluida_em)}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Nova revisão manual"
        description="Agende uma revisão avulsa para qualquer data"
        tone="amber" icon={<Clock className="w-5 h-5" />}>
        <div className="space-y-4">
          <div>
            <label className="label">Descrição *</label>
            <input className="input" value={descricao} onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex: Revisar mapa mental de Crase" autoFocus />
          </div>
          <div>
            <label className="label">Disciplina</label>
            <Select value={disciplinaId} onChange={(e) => setDisciplinaId(e.target.value)}>
              <option value="">Geral</option>
              {data.disciplinas.map((d) => <option key={d.id} value={d.id}>{d.nome}</option>)}
            </Select>
          </div>
          <div>
            <label className="label">Data</label>
            <input type="date" className="input" value={dataProgramada} onChange={(e) => setDataProgramada(e.target.value)} />
          </div>
          <button onClick={addManual} className="btn-primary w-full" disabled={!descricao.trim()}>Agendar revisão</button>
        </div>
      </Modal>
    </div>
  );
}
