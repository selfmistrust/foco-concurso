import { useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, Plus, Repeat, Trash2, Zap } from 'lucide-react';
import { AppData, uid } from '@/lib/types';
import { planSpacedReviews } from '@/lib/reviews';
import { Modal, Select } from '@/components/ui';

interface Props {
  data: AppData;
  update: (fn: (prev: AppData) => AppData) => void;
}

export function Ciclo({ data, update }: Props) {
  const [showAdd, setShowAdd] = useState(false);
  const [disciplinaId, setDisciplinaId] = useState('');
  const [horas, setHoras] = useState('1');
  // Index of the block currently being studied (cycle position)
  const [current, setCurrent] = useState(0);

  const blocos = data.blocos.slice().sort((a, b) => a.ordem - b.ordem);
  const currentBloco = blocos[current] ?? null;
  const currentDisc = currentBloco ? data.disciplinas.find((d) => d.id === currentBloco.disciplina_id) : null;

  const totalHoras = blocos.reduce((a, b) => a + b.horas, 0);

  function addBloco() {
    if (!disciplinaId) return;
    update((prev) => ({
      ...prev,
      blocos: [...prev.blocos, { id: uid(), disciplina_id: disciplinaId, horas: Number(horas) || 1, ordem: prev.blocos.length }],
    }));
    setDisciplinaId(''); setHoras('1'); setShowAdd(false);
  }

  function removeBloco(id: string) {
    update((prev) => ({
      ...prev,
      blocos: prev.blocos.filter((b) => b.id !== id).map((b, i) => ({ ...b, ordem: i })),
    }));
    setCurrent((c) => Math.min(c, Math.max(0, blocos.length - 2)));
  }

  function concluirBloco() {
    if (!currentBloco) return;
    // Register an automatic study session for the block's duration
    const sessao = {
      id: uid(),
      disciplina_id: currentBloco.disciplina_id,
      topico_id: null,
      duracao_seg: Math.round(currentBloco.horas * 3600),
      modo: 'ciclo' as const,
      data: new Date().toISOString().slice(0, 10),
    };
    update((prev) => ({
      ...prev,
      sessoes: [...prev.sessoes, sessao],
      revisoes: [...prev.revisoes, ...planSpacedReviews(prev, sessao.disciplina_id, null)],
    }));
    setCurrent((c) => (c + 1) % Math.max(1, blocos.length));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Ciclo de Estudos</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {blocos.length > 0
              ? `Fila dinâmica de ${blocos.length} blocos · ${totalHoras}h por rodada completa`
              : 'Monte uma fila flexível de matérias com pesos em horas.'}
          </p>
        </div>
        <button onClick={() => setShowAdd(true)} className="btn-primary" disabled={data.disciplinas.length === 0}>
          <Plus className="w-4 h-4" /> Adicionar bloco
        </button>
      </div>

      {/* Bloco atual */}
      {currentDisc && currentBloco && (
        <div className="card p-6 border-2 border-indigo-500/40 bg-gradient-to-br from-indigo-50 to-white dark:from-indigo-950/40 dark:to-slate-900">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-white text-xl font-bold shrink-0"
              style={{ backgroundColor: currentDisc.cor }}>
              {currentDisc.nome.charAt(0)}
            </div>
            <div className="flex-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                <Zap className="w-3.5 h-3.5" /> Vez de estudar agora
              </p>
              <p className="text-xl font-bold text-slate-800 dark:text-slate-100 mt-0.5">{currentDisc.nome}</p>
              <p className="text-sm text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> Bloco de {currentBloco.horas}h
              </p>
            </div>
            <button onClick={concluirBloco} className="btn-primary">
              <CheckCircle2 className="w-4 h-4" /> Concluir Bloco
            </button>
          </div>
        </div>
      )}

      {/* Fila */}
      {blocos.length === 0 ? (
        <div className="card p-8 text-center">
          <Repeat className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <p className="font-medium text-slate-600 dark:text-slate-300">Ciclo vazio</p>
          <p className="text-sm text-slate-400 dark:text-slate-500 mt-1">
            Adicione blocos de matérias (ex: Português 2h, Específicas 3h) para montar sua rotina.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {blocos.map((b, i) => {
            const d = data.disciplinas.find((x) => x.id === b.disciplina_id);
            const isCurrent = i === current;
            const isPast = i < current;
            return (
              <div key={b.id}
                className={`card p-4 flex items-center gap-3 transition-all ${isCurrent ? 'ring-2 ring-indigo-500' : isPast ? 'opacity-60' : ''}`}>
                <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
                  isPast ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400'
                    : isCurrent ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}>
                  {isPast ? <CheckCircle2 className="w-4 h-4" /> : i + 1}
                </span>
                <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: d?.cor ?? '#6366f1' }} />
                <p className={`flex-1 font-medium truncate ${isCurrent ? 'text-slate-900 dark:text-white' : 'text-slate-700 dark:text-slate-300'}`}>
                  {d?.nome ?? 'Disciplina removida'}
                </p>
                <span className="badge bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">{b.horas}h</span>
                {isCurrent && <ArrowRight className="w-4 h-4 text-indigo-500" />}
                <button onClick={() => removeBloco(b.id)} className="p-1.5 rounded-lg text-slate-300 dark:text-slate-600 hover:text-rose-500 transition-colors">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
          <p className="text-xs text-slate-400 dark:text-slate-500 text-center pt-2">
            Ao concluir o último bloco, o ciclo recomeça automaticamente do primeiro.
          </p>
        </div>
      )}

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Adicionar bloco ao ciclo">
        <div className="space-y-4">
          <div>
            <label className="label">Disciplina *</label>
            <Select value={disciplinaId} onChange={(e) => setDisciplinaId(e.target.value)}>
              <option value="">Selecione...</option>
              {data.disciplinas.map((d) => <option key={d.id} value={d.id}>{d.nome}</option>)}
            </Select>
          </div>
          <div>
            <label className="label">Horas neste bloco</label>
            <input type="number" step="0.5" min="0.5" className="input" value={horas} onChange={(e) => setHoras(e.target.value)} />
          </div>
          <button onClick={addBloco} className="btn-primary w-full" disabled={!disciplinaId}>Adicionar</button>
        </div>
      </Modal>
    </div>
  );
}
