import { useState } from 'react';
import { BookOpen, Cat, NotebookPen, Pencil, Plus, Search, Tag, Trash2 } from 'lucide-react';
import { AppData, Erro, formatDateBR, todayISO, uid } from '@/lib/types';
import { ConfirmModal, Modal, EmptyState, Select } from '@/components/ui';

interface Props {
  data: AppData;
  update: (fn: (prev: AppData) => AppData) => void;
}

export function CadernoErros({ data, update }: Props) {
  const [showAdd, setShowAdd] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [filtroDisc, setFiltroDisc] = useState('');
  const [pendingDelete, setPendingDelete] = useState<Erro | null>(null);
  const [busca, setBusca] = useState('');

  const [disciplinaId, setDisciplinaId] = useState('');
  const [topicoId, setTopicoId] = useState('');
  const [enunciado, setEnunciado] = useState('');
  const [motivo, setMotivo] = useState('');
  const [puloGato, setPuloGato] = useState('');
  const [tags, setTags] = useState('');

  const erros = data.erros
    .filter((e) => (filtroDisc ? e.disciplina_id === filtroDisc : true))
    .filter((e) => {
      if (!busca.trim()) return true;
      const q = busca.toLowerCase();
      return (
        e.enunciado.toLowerCase().includes(q) ||
        e.motivo.toLowerCase().includes(q) ||
        e.pulo_gato.toLowerCase().includes(q) ||
        e.tags.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => b.data.localeCompare(a.data));

  const allTags = Array.from(new Set(data.erros.flatMap((e) => e.tags.split(',').map((t) => t.trim()).filter(Boolean))));

  function resetForm() {
    setDisciplinaId(''); setTopicoId(''); setEnunciado(''); setMotivo(''); setPuloGato(''); setTags('');
    setEditId(null);
  }

  function openNew() {
    resetForm();
    setShowAdd(true);
  }

  function openEdit(e: Erro) {
    setEditId(e.id);
    setDisciplinaId(e.disciplina_id ?? '');
    setTopicoId(e.topico_id ?? '');
    setEnunciado(e.enunciado);
    setMotivo(e.motivo);
    setPuloGato(e.pulo_gato);
    setTags(e.tags);
    setShowAdd(true);
  }

  function save() {
    if (!enunciado.trim()) return;
    if (editId) {
      update((prev) => ({
        ...prev,
        erros: prev.erros.map((e) =>
          e.id === editId
            ? {
                ...e, disciplina_id: disciplinaId || null, topico_id: topicoId || null,
                enunciado: enunciado.trim(), motivo: motivo.trim(),
                pulo_gato: puloGato.trim(), tags: tags.trim(),
              }
            : e,
        ),
      }));
    } else {
      const novo: Erro = {
        id: uid(),
        disciplina_id: disciplinaId || null,
        topico_id: topicoId || null,
        enunciado: enunciado.trim(),
        motivo: motivo.trim(),
        pulo_gato: puloGato.trim(),
        tags: tags.trim(),
        data: todayISO(),
      };
      update((prev) => ({ ...prev, erros: [...prev.erros, novo] }));
    }
    resetForm();
    setShowAdd(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Caderno de Erros</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {data.erros.length > 0
              ? `${data.erros.length} ${data.erros.length === 1 ? 'erro registrado' : 'erros registrados'} — leitura rápida na semana da prova.`
              : 'Registre por que errou questões importantes para não repetir.'}
          </p>
        </div>
        <button onClick={openNew} className="btn-primary"><Plus className="w-4 h-4" /> Novo registro</button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" value={busca} onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por enunciado, motivo, regra ou tag..." />
        </div>
        <Select className="sm:w-56" value={filtroDisc} onChange={(e) => setFiltroDisc(e.target.value)}>
          <option value="">Todas as matérias</option>
          {data.disciplinas.map((d) => <option key={d.id} value={d.id}>{d.nome}</option>)}
        </Select>
      </div>

      {/* Tag chips */}
      {allTags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {allTags.map((tag) => (
            <button key={tag} onClick={() => setBusca(tag)}
              className="badge bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-indigo-100 dark:hover:bg-indigo-950/60 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
              <Tag className="w-3 h-3" /> {tag}
            </button>
          ))}
          {busca && (
            <button onClick={() => setBusca('')} className="badge bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-300">
              limpar busca
            </button>
          )}
        </div>
      )}

      {/* Entries */}
      {erros.length === 0 ? (
        <div className="card p-8">
          <EmptyState icon={<Cat className="w-8 h-8" />} title="Nenhum registro encontrado"
            description="Registre o resumo do enunciado, o motivo do erro e o pulo do gato para revisar antes da prova." />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {erros.map((e) => {
            const d = data.disciplinas.find((x) => x.id === e.disciplina_id);
            return (
              <div key={e.id} className="card p-5 group">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: d?.cor ?? '#64748b' }} />
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{d?.nome ?? 'Geral'} · {formatDateBR(e.data)}</p>
                  </div>
                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => openEdit(e)}
                      className="p-1.5 rounded-lg text-slate-300 dark:text-slate-600 hover:text-indigo-500 transition-colors"
                      title="Editar registro">
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button onClick={() => setPendingDelete(e)}
                      className="p-1.5 rounded-lg text-slate-300 dark:text-slate-600 hover:text-rose-500 transition-colors"
                      title="Excluir registro">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="mt-2 text-sm font-medium text-slate-800 dark:text-slate-100 flex gap-2">
                  <BookOpen className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" /> {e.enunciado}
                </p>
                {e.motivo && (
                  <p className="mt-2 text-sm text-rose-600 dark:text-rose-300">
                    <span className="font-semibold">Motivo:</span> {e.motivo}
                  </p>
                )}
                {e.pulo_gato && (
                  <div className="mt-3 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900">
                    <p className="text-sm text-emerald-700 dark:text-emerald-300 flex gap-2">
                      <Cat className="w-4 h-4 shrink-0 mt-0.5" />
                      <span><span className="font-semibold">Pulo do gato:</span> {e.pulo_gato}</span>
                    </p>
                  </div>
                )}
                {e.tags && (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {e.tags.split(',').map((t) => t.trim()).filter(Boolean).map((t) => (
                      <span key={t} className="badge bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-[11px]">#{t}</span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal open={showAdd} onClose={() => { setShowAdd(false); resetForm(); }} title={editId ? 'Editar registro de erro' : 'Novo registro de erro'}
        description="Enunciado, motivo do erro e o pulo do gato para revisar antes da prova"
        tone="rose" icon={<NotebookPen className="w-5 h-5" />}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Matéria</label>
              <Select value={disciplinaId} onChange={(e) => { setDisciplinaId(e.target.value); setTopicoId(''); }}>
                <option value="">Geral</option>
                {data.disciplinas.map((d) => <option key={d.id} value={d.id}>{d.nome}</option>)}
              </Select>
            </div>
            <div>
              <label className="label">Tópico</label>
              <Select value={topicoId} onChange={(e) => setTopicoId(e.target.value)} disabled={!disciplinaId}>
                <option value="">Nenhum</option>
                {data.topicos.filter((t) => t.disciplina_id === disciplinaId).map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
              </Select>
            </div>
          </div>
          <div>
            <label className="label">Enunciado resumido *</label>
            <textarea className="input min-h-[70px]" value={enunciado} onChange={(e) => setEnunciado(e.target.value)}
              placeholder="Resuma a questão que você errou..." />
          </div>
          <div>
            <label className="label">Motivo do erro</label>
            <textarea className="input min-h-[60px]" value={motivo} onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ex: confundi os conceitos, esqueci a regra, falta de atenção..." />
          </div>
          <div>
            <label className="label">Pulo do gato / Regra</label>
            <textarea className="input min-h-[60px]" value={puloGato} onChange={(e) => setPuloGato(e.target.value)}
              placeholder="A regra ou dica que resolve essa questão..." />
          </div>
          <div>
            <label className="label">Tags (separadas por vírgula)</label>
            <input className="input" value={tags} onChange={(e) => setTags(e.target.value)}
              placeholder="Ex: crase, concordancia" />
          </div>
          <button onClick={save} className="btn-primary w-full" disabled={!enunciado.trim()}>
            {editId ? 'Salvar alterações' : 'Salvar registro'}
          </button>
        </div>
      </Modal>

      <ConfirmModal
        open={pendingDelete !== null}
        title="Excluir registro"
        message="Excluir este registro do caderno de erros?"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) update((prev) => ({ ...prev, erros: prev.erros.filter((x) => x.id !== pendingDelete.id) }));
          setPendingDelete(null);
        }}
      />
    </div>
  );
}
