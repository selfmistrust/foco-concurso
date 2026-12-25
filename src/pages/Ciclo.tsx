import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, GripVertical, Plus, Repeat, Sparkles, Trash2, Zap } from 'lucide-react';
import { AppData, Disciplina, uid } from '@/lib/types';
import { planSpacedReviews } from '@/lib/reviews';
import { disciplinaProgress } from '@/lib/stats';
import { ConfirmModal, Modal, Select } from '@/components/ui';

interface Props {
  data: AppData;
  update: (fn: (prev: AppData) => AppData) => void;
}

// Saves the block currently being studied so the cycle position survives reloads.
const CICLO_POS_KEY = 'fococoncurso:ciclo-atual';
// Blocks already concluded in the current round (independent of their position,
// so reordering a block never marks it as done).
const CICLO_DONE_KEY = 'fococoncurso:ciclo-concluidos';

function loadCicloPosition(blocos: { id: string }[]): number {
  try {
    const savedId = localStorage.getItem(CICLO_POS_KEY);
    if (!savedId) return 0;
    const index = blocos.findIndex((b) => b.id === savedId);
    return index >= 0 ? index : 0;
  } catch {
    return 0;
  }
}

function loadCompletedIds(blocos: { id: string }[]): string[] {
  try {
    const raw = localStorage.getItem(CICLO_DONE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = new Set(blocos.map((b) => b.id));
    return parsed.filter((id): id is string => typeof id === 'string' && valid.has(id));
  } catch {
    return [];
  }
}

type EstrategiaCiclo = 'peso' | 'restantes' | 'igual';

const ESTRATEGIAS: { value: EstrategiaCiclo; label: string }[] = [
  { value: 'peso', label: 'Peso da disciplina' },
  { value: 'restantes', label: 'Tópicos restantes' },
  { value: 'igual', label: 'Igual para todas' },
];

/** Splits totalHours into 0.5h units proportionally to the weights (largest remainder). */
function allocateHours(totalHours: number, entries: { id: string; weight: number }[]): Map<string, number> {
  const result = new Map<string, number>();
  const positives = entries.filter((e) => e.weight > 0);
  if (positives.length === 0 || totalHours <= 0) return result;
  const totalUnits = Math.max(1, Math.round(totalHours / 0.5));
  const totalWeight = positives.reduce((a, e) => a + e.weight, 0);
  const raw = positives.map((e) => ({ id: e.id, exact: (e.weight / totalWeight) * totalUnits }));
  const units = new Map(raw.map((r) => [r.id, Math.floor(r.exact)]));
  let assigned = [...units.values()].reduce((a, b) => a + b, 0);
  const byRemainder = [...raw].sort(
    (a, b) => b.exact - Math.floor(b.exact) - (a.exact - Math.floor(a.exact)),
  );
  let i = 0;
  while (assigned < totalUnits && byRemainder.length > 0) {
    const id = byRemainder[i % byRemainder.length].id;
    units.set(id, (units.get(id) ?? 0) + 1);
    assigned++;
    i++;
  }
  // Guarantee at least 0.5h to every weighted discipline when there are enough units.
  if (totalUnits >= positives.length) {
    for (const p of positives) {
      if ((units.get(p.id) ?? 0) === 0) {
        let donor = positives[0];
        for (const q of positives) {
          if ((units.get(q.id) ?? 0) > (units.get(donor.id) ?? 0)) donor = q;
        }
        if ((units.get(donor.id) ?? 0) > 1) {
          units.set(donor.id, (units.get(donor.id) ?? 0) - 1);
          units.set(p.id, 1);
        }
      }
    }
  }
  for (const [id, u] of units) {
    if (u > 0) result.set(id, u * 0.5);
  }
  return result;
}

export function Ciclo({ data, update }: Props) {
  const [showAdd, setShowAdd] = useState(false);
  const [disciplinaId, setDisciplinaId] = useState('');
  const [horas, setHoras] = useState('1');
  const [showGenerate, setShowGenerate] = useState(false);
  const [genHours, setGenHours] = useState('10');
  const [genStrategy, setGenStrategy] = useState<EstrategiaCiclo>('peso');
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [genOrder, setGenOrder] = useState<string[]>([]);
  const [dragPreviewId, setDragPreviewId] = useState<string | null>(null);
  const [dropPreviewIndex, setDropPreviewIndex] = useState<number | null>(null);
  const [pendingRemoveId, setPendingRemoveId] = useState<string | null>(null);

  const blocos = data.blocos.slice().sort((a, b) => a.ordem - b.ordem);
  // Index of the block currently being studied (cycle position)
  const [current, setCurrent] = useState(() => loadCicloPosition(blocos));
  const [completedIds, setCompletedIds] = useState<string[]>(() => loadCompletedIds(blocos));
  const currentBloco = blocos[current] ?? null;
  const currentDisc = currentBloco ? data.disciplinas.find((d) => d.id === currentBloco.disciplina_id) : null;

  const currentId = currentBloco?.id;
  useEffect(() => {
    try {
      if (currentId) localStorage.setItem(CICLO_POS_KEY, currentId);
      else localStorage.removeItem(CICLO_POS_KEY);
    } catch { /* storage unavailable: position just won't persist */ }
  }, [currentId]);

  useEffect(() => {
    try {
      localStorage.setItem(CICLO_DONE_KEY, JSON.stringify(completedIds));
    } catch { /* storage unavailable: round progress just won't persist */ }
  }, [completedIds]);

  const totalHoras = blocos.reduce((a, b) => a + b.horas, 0);

  // ---- Auto-generation preview ----
  const sortedDiscs = data.disciplinas.slice().sort((a, b) => a.ordem - b.ordem);
  function weightFor(d: Disciplina): number {
    if (genStrategy === 'igual') return 1;
    if (genStrategy === 'restantes') {
      const p = disciplinaProgress(data, d.id);
      const restando = p.total - p.done;
      return restando > 0 ? restando : 0;
    }
    return d.peso_horas || 0;
  }
  let genWeights = sortedDiscs.map((d) => ({ id: d.id, weight: weightFor(d) }));
  if (genStrategy === 'restantes' && genWeights.every((w) => w.weight === 0)) {
    genWeights = sortedDiscs.map((d) => ({ id: d.id, weight: d.peso_horas || 1 }));
  }
  const genAlloc = allocateHours(Number(genHours) || 0, genWeights);
  const genPreview = sortedDiscs
    .map((d) => ({ disciplina: d, horas: genAlloc.get(d.id) ?? 0 }))
    .filter((e) => e.horas > 0);
  const genTotal = genPreview.reduce((a, e) => a + e.horas, 0);
  const genMax = Math.max(1, ...genPreview.map((e) => e.horas));
  const genOrderMap = new Map(genOrder.map((id, i) => [id, i]));
  const genPreviewOrdered = [...genPreview].sort((a, b) => {
    const ai = genOrderMap.get(a.disciplina.id) ?? 1000 + a.disciplina.ordem;
    const bi = genOrderMap.get(b.disciplina.id) ?? 1000 + b.disciplina.ordem;
    return ai - bi;
  });

  function openGenerate() {
    setGenOrder(sortedDiscs.map((d) => d.id));
    setShowGenerate(true);
  }

  function gerarCicloAutomatico() {
    if (genPreviewOrdered.length === 0) return;
    update((prev) => ({
      ...prev,
      blocos: genPreviewOrdered.map((e, i) => ({
        id: uid(),
        disciplina_id: e.disciplina.id,
        horas: e.horas,
        ordem: i,
      })),
    }));
    setCompletedIds([]);
    setCurrent(0);
    setShowGenerate(false);
  }

  function handlePreviewDragStart(e: React.DragEvent, id: string) {
    setDragPreviewId(id);
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', id); } catch { /* synthetic events may reject setData */ }
    }
  }

  function handlePreviewDragOver(e: React.DragEvent, index: number) {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    const rect = e.currentTarget.getBoundingClientRect();
    const after = e.clientY > rect.top + rect.height / 2;
    setDropPreviewIndex(after ? index + 1 : index);
  }

  function handlePreviewDrop(e: React.DragEvent) {
    e.preventDefault();
    if (dragPreviewId !== null && dropPreviewIndex !== null) {
      const ids = genPreviewOrdered.map((x) => x.disciplina.id);
      const from = ids.indexOf(dragPreviewId);
      if (from >= 0) {
        const [moved] = ids.splice(from, 1);
        let to = dropPreviewIndex;
        if (to > from) to -= 1;
        to = Math.max(0, Math.min(ids.length, to));
        ids.splice(to, 0, moved);
        setGenOrder(ids);
      }
    }
    setDragPreviewId(null);
    setDropPreviewIndex(null);
  }

  function addBloco() {
    if (!disciplinaId) return;
    update((prev) => ({
      ...prev,
      blocos: [...prev.blocos, { id: uid(), disciplina_id: disciplinaId, horas: Number(horas) || 1, ordem: prev.blocos.length }],
    }));
    setDisciplinaId(''); setHoras('1'); setShowAdd(false);
  }

  function removeBloco(id: string) {
    const currentId = blocos[current]?.id ?? null;
    const remaining = blocos.filter((b) => b.id !== id);
    const remainingDone = completedIds.filter((cid) => cid !== id);
    update((prev) => ({
      ...prev,
      blocos: prev.blocos.filter((b) => b.id !== id).map((b, i) => ({ ...b, ordem: i })),
    }));
    if (currentId && currentId !== id) {
      setCompletedIds(remainingDone);
      setCurrent(Math.max(0, remaining.findIndex((b) => b.id === currentId)));
    } else {
      const firstOpen = remaining.findIndex((b) => !remainingDone.includes(b.id));
      if (firstOpen >= 0) {
        setCompletedIds(remainingDone);
        setCurrent(firstOpen);
      } else {
        // Round complete (or list empty): start fresh.
        setCompletedIds([]);
        setCurrent(0);
      }
    }
  }

  // ---- Drag & drop reordering ----
  function reorderBloco(draggedId: string, insertAt: number) {
    const from = blocos.findIndex((b) => b.id === draggedId);
    if (from < 0) return;
    const reordered = [...blocos];
    const [moved] = reordered.splice(from, 1);
    let to = insertAt;
    if (to > from) to -= 1;
    to = Math.max(0, Math.min(reordered.length, to));
    reordered.splice(to, 0, moved);
    if (reordered.every((b, i) => b.id === blocos[i].id)) return;
    // Keep the "current block" highlight on the same block after reordering.
    const currentId = blocos[current]?.id;
    update((prev) => ({
      ...prev,
      blocos: reordered.map((b, i) => ({ ...b, ordem: i })),
    }));
    if (currentId) setCurrent(Math.max(0, reordered.findIndex((b) => b.id === currentId)));
  }

  function handleDragStart(e: React.DragEvent, id: string) {
    setDragId(id);
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', id); } catch { /* synthetic events may reject setData */ }
    }
  }

  function handleDragOver(e: React.DragEvent, index: number) {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    const rect = e.currentTarget.getBoundingClientRect();
    const after = e.clientY > rect.top + rect.height / 2;
    setDropIndex(after ? index + 1 : index);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    if (dragId !== null && dropIndex !== null) reorderBloco(dragId, dropIndex);
    setDragId(null);
    setDropIndex(null);
  }

  function endDrag() {
    setDragId(null);
    setDropIndex(null);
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
    const validIds = new Set(blocos.map((b) => b.id));
    const doneSet = new Set([...completedIds.filter((cid) => validIds.has(cid)), currentBloco.id]);
    const nextIndex = blocos.findIndex((b) => !doneSet.has(b.id));
    if (nextIndex >= 0) {
      setCompletedIds([...doneSet]);
      setCurrent(nextIndex);
    } else {
      // Round complete: clear progress and restart from the first block.
      setCompletedIds([]);
      setCurrent(0);
    }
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
        <div className="flex flex-wrap gap-2">
          <button onClick={openGenerate} className="btn-secondary" disabled={data.disciplinas.length === 0}
            title="Montar o ciclo automaticamente a partir das disciplinas">
            <Sparkles className="w-4 h-4" /> Gerar automaticamente
          </button>
          <button onClick={() => setShowAdd(true)} className="btn-primary" disabled={data.disciplinas.length === 0}>
            <Plus className="w-4 h-4" /> Adicionar bloco
          </button>
        </div>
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
            Adicione blocos de matérias (ex: Português 2h, Específicas 3h) para montar sua rotina — ou use
            "Gerar automaticamente" para montar a partir do peso das disciplinas.
          </p>
        </div>
      ) : (
        <div className="space-y-2"
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropIndex(null); }}>
          {blocos.map((b, i) => {
            const d = data.disciplinas.find((x) => x.id === b.disciplina_id);
            const isCurrent = i === current;
            const isPast = !isCurrent && completedIds.includes(b.id);
            return (
              <div key={b.id}
                draggable
                onDragStart={(e) => handleDragStart(e, b.id)}
                onDragOver={(e) => handleDragOver(e, i)}
                onDrop={handleDrop}
                onDragEnd={endDrag}
                title="Arraste para reordenar"
                className={`card p-4 flex items-center gap-3 transition-all cursor-grab active:cursor-grabbing ${
                  isCurrent ? 'ring-2 ring-indigo-500' : isPast ? 'opacity-60' : ''
                } ${dragId === b.id ? 'opacity-40' : ''} ${
                  dropIndex === i ? 'border-t-2 border-t-indigo-500' : ''
                } ${dropIndex === i + 1 ? 'border-b-2 border-b-indigo-500' : ''}`}>
                <GripVertical className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0" />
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
                <button onClick={() => setPendingRemoveId(b.id)} title="Remover bloco"
                  className="p-1.5 rounded-lg text-slate-300 dark:text-slate-600 hover:text-rose-500 transition-colors shrink-0">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
          <p className="text-xs text-slate-400 dark:text-slate-500 text-center pt-2">
            Arraste os blocos para reordenar. Ao concluir o último bloco, o ciclo recomeça automaticamente do primeiro.
          </p>
        </div>
      )}

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Adicionar bloco ao ciclo"
        description="Escolha a disciplina e as horas deste bloco"
        tone="emerald" icon={<Repeat className="w-5 h-5" />}>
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

      <Modal open={showGenerate} onClose={() => setShowGenerate(false)} title="Gerar ciclo automaticamente" tone="violet"
        description="Distribui as horas da rodada entre as disciplinas e substitui o ciclo atual"
        icon={<Sparkles className="w-5 h-5" />}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Horas por rodada</label>
              <input type="number" step="0.5" min="0.5" className="input" value={genHours}
                onChange={(e) => setGenHours(e.target.value)} />
            </div>
            <div>
              <label className="label">Estratégia</label>
              <Select value={genStrategy} onChange={(e) => setGenStrategy(e.target.value as EstrategiaCiclo)}>
                {ESTRATEGIAS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </Select>
            </div>
          </div>

          {genPreview.length === 0 ? (
            <p className="text-sm text-slate-400 dark:text-slate-500">
              Nenhuma disciplina para incluir. Cadastre disciplinas no Edital primeiro.
            </p>
          ) : (
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
                Prévia — {genPreview.length} {genPreview.length === 1 ? 'bloco' : 'blocos'} · {genTotal}h
              </p>
              <ul className="space-y-2"
                onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropPreviewIndex(null); }}>
                {genPreviewOrdered.map((e, i) => (
                  <li key={e.disciplina.id}
                    draggable
                    onDragStart={(ev) => handlePreviewDragStart(ev, e.disciplina.id)}
                    onDragOver={(ev) => handlePreviewDragOver(ev, i)}
                    onDrop={handlePreviewDrop}
                    onDragEnd={() => { setDragPreviewId(null); setDropPreviewIndex(null); }}
                    title="Arraste para reordenar"
                    className={`flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 cursor-grab active:cursor-grabbing transition-all ${
                      dragPreviewId === e.disciplina.id ? 'opacity-40' : ''
                    } ${dropPreviewIndex === i ? 'border-t-2 border-t-indigo-500' : ''} ${
                      dropPreviewIndex === i + 1 ? 'border-b-2 border-b-indigo-500' : ''
                    }`}>
                    <GripVertical className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0" />
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: e.disciplina.cor }} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">{e.disciplina.nome}</p>
                      <div className="h-1.5 mt-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${(e.horas / genMax) * 100}%`, backgroundColor: e.disciplina.cor }}
                        />
                      </div>
                    </div>
                    <span className="badge bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 shrink-0">
                      {e.horas}h
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-slate-400 dark:text-slate-500">
                Arraste os blocos da prévia para definir a ordem. Ao gerar, os blocos atuais serão substituídos.
              </p>
            </div>
          )}

          <button onClick={gerarCicloAutomatico} className="btn-primary w-full" disabled={genPreview.length === 0}>
            <Sparkles className="w-4 h-4" /> Gerar ciclo ({genTotal}h)
          </button>
        </div>
      </Modal>

      <ConfirmModal
        open={pendingRemoveId !== null}
        title="Remover bloco"
        message="Remover este bloco do ciclo de estudos?"
        confirmLabel="Remover bloco"
        onCancel={() => setPendingRemoveId(null)}
        onConfirm={() => { if (pendingRemoveId) removeBloco(pendingRemoveId); setPendingRemoveId(null); }}
      />
    </div>
  );
}
