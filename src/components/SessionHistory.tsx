import { useState } from 'react';
import { Clock, History, Pencil, Plus, Trash2 } from 'lucide-react';
import { AppData, SessaoEstudo, formatDateBR, formatSeconds, todayISO, uid } from '@/lib/types';
import { planSpacedReviews } from '@/lib/reviews';
import { ConfirmModal, EmptyState, Modal, Select } from '@/components/ui';

interface Props {
  data: AppData;
  update: (fn: (prev: AppData) => AppData) => void;
}

const MODOS: { value: SessaoEstudo['modo']; label: string }[] = [
  { value: 'livre', label: 'Cronômetro livre' },
  { value: 'pomodoro', label: 'Pomodoro' },
  { value: 'ciclo', label: 'Ciclo de estudos' },
];

const modoStyles: Record<SessaoEstudo['modo'], string> = {
  livre: 'bg-sky-100 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300',
  pomodoro: 'bg-indigo-100 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300',
  ciclo: 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300',
};

const modoLabel = (m: SessaoEstudo['modo']) => MODOS.find((x) => x.value === m)?.label ?? m;

export function SessionHistory({ data, update }: Props) {
  const [filterDisc, setFilterDisc] = useState('');
  const [limit, setLimit] = useState(10);

  const [formOpen, setFormOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [eDisc, setEDisc] = useState('');
  const [eTopico, setETopico] = useState('');
  const [eMinutos, setEMinutos] = useState('');
  const [eData, setEData] = useState(todayISO());
  const [eModo, setEModo] = useState<SessaoEstudo['modo']>('livre');
  const [agendar, setAgendar] = useState(true);
  const [pendingDelete, setPendingDelete] = useState<SessaoEstudo | null>(null);

  const sessoes = data.sessoes
    .filter((s) => !filterDisc || s.disciplina_id === filterDisc)
    .slice()
    .sort((a, b) => b.data.localeCompare(a.data) || b.duracao_seg - a.duracao_seg);
  const totalSeg = sessoes.reduce((a, s) => a + s.duracao_seg, 0);
  const editTopicos = data.topicos.filter((t) => t.disciplina_id === eDisc);

  function openNew() {
    setEditId(null);
    setEDisc(''); setETopico('');
    setEMinutos('60'); setEData(todayISO()); setEModo('livre');
    setAgendar(true);
    setFormOpen(true);
  }

  function openEdit(s: SessaoEstudo) {
    setEditId(s.id);
    setEDisc(s.disciplina_id ?? '');
    setETopico(s.topico_id ?? '');
    setEMinutos(String(Math.max(1, Math.round(s.duracao_seg / 60))));
    setEData(s.data);
    setEModo(s.modo);
    setFormOpen(true);
  }

  function saveSessao() {
    const segs = Math.round((Number(eMinutos) || 0) * 60);
    if (segs <= 0) return;
    if (editId) {
      update((prev) => ({
        ...prev,
        sessoes: prev.sessoes.map((s) =>
          s.id === editId
            ? {
                ...s, disciplina_id: eDisc || null, topico_id: eTopico || null,
                duracao_seg: segs, data: eData || todayISO(), modo: eModo,
              }
            : s,
        ),
      }));
    } else {
      const nova: SessaoEstudo = {
        id: uid(), disciplina_id: eDisc || null, topico_id: eTopico || null,
        duracao_seg: segs, data: eData || todayISO(), modo: eModo,
      };
      update((prev) => ({
        ...prev,
        sessoes: [...prev.sessoes, nova],
        revisoes: agendar
          ? [...prev.revisoes, ...planSpacedReviews(prev, nova.disciplina_id, nova.topico_id)]
          : prev.revisoes,
      }));
    }
    setFormOpen(false);
  }

  function remove(s: SessaoEstudo) {
    update((prev) => ({ ...prev, sessoes: prev.sessoes.filter((x) => x.id !== s.id) }));
  }

  return (
    <div className="card p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <History className="w-4 h-4 text-indigo-500" /> Histórico de sessões
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            {sessoes.length} {sessoes.length === 1 ? 'sessão' : 'sessões'} · {formatSeconds(totalSeg)} no total
          </p>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <Select className="sm:w-56" value={filterDisc} onChange={(e) => { setFilterDisc(e.target.value); setLimit(10); }}>
            <option value="">Todas as disciplinas</option>
            {data.disciplinas.map((d) => <option key={d.id} value={d.id}>{d.nome}</option>)}
          </Select>
          <button onClick={openNew} className="btn-primary shrink-0">
            <Plus className="w-4 h-4" /> Sessão manual
          </button>
        </div>
      </div>

      {sessoes.length === 0 ? (
        <EmptyState icon={<History className="w-6 h-6" />} title="Nenhuma sessão registrada"
          description="Use o cronômetro ou adicione uma sessão manualmente. As sessões salvas aparecem aqui." />
      ) : (
        <>
          <ul className="space-y-2">
            {sessoes.slice(0, limit).map((s) => {
              const d = data.disciplinas.find((x) => x.id === s.disciplina_id);
              const top = data.topicos.find((t) => t.id === s.topico_id);
              return (
                <li key={s.id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: d?.cor ?? '#64748b' }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
                      {d?.nome ?? 'Geral'}{top ? ` · ${top.nome}` : ''}
                    </p>
                    <p className="text-xs text-slate-400">
                      {formatDateBR(s.data)} · {formatSeconds(s.duracao_seg)}
                    </p>
                  </div>
                  <span className={`badge hidden sm:inline-flex ${modoStyles[s.modo]}`}>{modoLabel(s.modo)}</span>
                  <button onClick={() => openEdit(s)} title="Editar sessão"
                    className="p-1.5 rounded-lg text-slate-300 dark:text-slate-600 hover:text-indigo-500 transition-colors">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button onClick={() => setPendingDelete(s)} title="Excluir sessão"
                    className="p-1.5 rounded-lg text-slate-300 dark:text-slate-600 hover:text-rose-500 transition-colors">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              );
            })}
          </ul>
          {sessoes.length > limit && (
            <button onClick={() => setLimit((l) => l + 20)} className="btn-secondary w-full text-sm">
              Mostrar mais ({sessoes.length - limit} restantes)
            </button>
          )}
        </>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editId ? 'Editar sessão de estudo' : 'Nova sessão manual'}
        description="Matéria, duração e data — com agendamento opcional de revisões"
        tone="sky" icon={<History className="w-5 h-5" />}>
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label">Matéria</label>
              <Select value={eDisc} onChange={(e) => { setEDisc(e.target.value); setETopico(''); }}>
                <option value="">Geral</option>
                {data.disciplinas.map((d) => <option key={d.id} value={d.id}>{d.nome}</option>)}
              </Select>
            </div>
            <div>
              <label className="label">Tópico</label>
              <Select value={eTopico} onChange={(e) => setETopico(e.target.value)} disabled={!eDisc}>
                <option value="">Nenhum</option>
                {editTopicos.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="label">Duração (min) *</label>
              <input type="number" min="1" className="input" value={eMinutos}
                onChange={(e) => setEMinutos(e.target.value)} />
            </div>
            <div>
              <label className="label">Data</label>
              <input type="date" className="input" value={eData} onChange={(e) => setEData(e.target.value)} />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="label">Modo</label>
              <Select value={eModo} onChange={(e) => setEModo(e.target.value as SessaoEstudo['modo'])}>
                {MODOS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
              </Select>
            </div>
          </div>
          {!editId && (
            <label className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300 cursor-pointer">
              <input type="checkbox" checked={agendar} onChange={(e) => setAgendar(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500" />
              <span>Agendar revisões espaçadas deste bloco (25/50 dias, ajustadas ao prazo da prova)</span>
            </label>
          )}
          <button onClick={saveSessao} className="btn-primary w-full" disabled={!eMinutos || Number(eMinutos) <= 0}>
            {editId ? 'Salvar alterações' : 'Adicionar sessão'}
          </button>
        </div>
      </Modal>

      <ConfirmModal
        open={pendingDelete !== null}
        title="Excluir sessão"
        message="Excluir esta sessão de estudo? As horas serão removidas do seu histórico."
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => { if (pendingDelete) remove(pendingDelete); setPendingDelete(null); }}
      />
    </div>
  );
}
