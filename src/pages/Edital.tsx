import { useMemo, useRef, useState } from 'react';
import {
  ChevronDown, ChevronRight, ClipboardPaste, Download, Layers, Pencil,
  Plus, School, Trash2, Upload,
} from 'lucide-react';
import { AppData, Concurso, Disciplina, DISCIPLINA_COLORS, Topico, uid } from '@/lib/types';
import { disciplinaProgress, overallEditalProgress } from '@/lib/stats';
import { downloadText, editalToCSV, importEditalCSV } from '@/lib/csv';
import { Modal, ProgressBar, EmptyState } from '@/components/ui';

interface Props {
  data: AppData;
  update: (fn: (prev: AppData) => AppData) => void;
}

/** Splits pasted text into topic names: one per line, dropping bullets, numbering and duplicates. */
function parseTopicList(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const name = raw
      .replace(/^\s*(?:[-*•·]|\d+(?:\.\d+)*[.)]?)\s+/, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

export function Edital({ data, update }: Props) {
  const [showNewDisc, setShowNewDisc] = useState(false);
  const [showNewConc, setShowNewConc] = useState(false);
  const [newTopicBy, setNewTopicBy] = useState<string | null>(null);
  const [bulkFor, setBulkFor] = useState<string | null>(null);
  const [bulkText, setBulkText] = useState('');
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  const importFileRef = useRef<HTMLInputElement>(null);
  const [expanded, setExpanded] = useState<string[]>(() => (data.disciplinas.length > 0 ? [data.disciplinas[0].id] : []));

  // Edição de concurso e tópico
  const [editConcId, setEditConcId] = useState<string | null>(null);
  const [editTopico, setEditTopico] = useState<Topico | null>(null);

  const [concNome, setConcNome] = useState('');
  const [concOrgao, setConcOrgao] = useState('');
  const [concData, setConcData] = useState('');
  const [discNome, setDiscNome] = useState('');
  const [discPeso, setDiscPeso] = useState('1');
  const [topicName, setTopicName] = useState('');

  const edital = overallEditalProgress(data);
  const bulkDisc = bulkFor ? data.disciplinas.find((d) => d.id === bulkFor) : null;
  const bulkExisting = new Set(
    data.topicos.filter((t) => t.disciplina_id === bulkFor).map((t) => t.nome.trim().toLowerCase()),
  );
  const bulkParsed = bulkText.trim() ? parseTopicList(bulkText) : [];
  const bulkNew = bulkParsed.filter((n) => !bulkExisting.has(n.toLowerCase()));
  const importPreview = useMemo(
    () => (importText.trim() ? importEditalCSV(data, importText) : null),
    [data, importText],
  );

  function exportCSV() {
    downloadText(`fococoncurso-edital-${new Date().toISOString().slice(0, 10)}.csv`, editalToCSV(data));
  }

  function confirmImport() {
    if (!importText.trim()) return;
    update((prev) => importEditalCSV(prev, importText).data);
    setImportText('');
    setShowImport(false);
  }

  function openEditConcurso(c: Concurso) {
    setEditConcId(c.id);
    setConcNome(c.nome);
    setConcOrgao(c.orgao ?? '');
    setConcData(c.data_prova ?? '');
    setShowNewConc(true);
  }

  function saveConcurso() {
    if (!concNome.trim() || !editConcId) return;
    update((prev) => ({
      ...prev,
      concursos: prev.concursos.map((c) =>
        c.id === editConcId
          ? { ...c, nome: concNome.trim(), orgao: concOrgao.trim(), data_prova: concData || null }
          : c,
      ),
    }));
    setConcNome(''); setConcOrgao(''); setConcData(''); setEditConcId(null); setShowNewConc(false);
  }

  function saveTopico() {
    if (!editTopico || !editTopico.nome.trim()) return;
    update((prev) => ({
      ...prev,
      topicos: prev.topicos.map((t) => (t.id === editTopico.id ? { ...t, nome: editTopico.nome.trim() } : t)),
    }));
    setEditTopico(null);
  }

  function addConcurso() {
    if (!concNome.trim()) return;
    update((prev) => ({
      ...prev,
      concursos: [
        ...prev.concursos,
        { id: uid(), nome: concNome.trim(), orgao: concOrgao.trim(), data_prova: concData || null },
      ],
    }));
    setConcNome(''); setConcOrgao(''); setConcData(''); setShowNewConc(false);
  }

  function addDisciplina() {
    if (!discNome.trim()) return;
    update((prev) => ({
      ...prev,
      disciplinas: [
        ...prev.disciplinas,
        {
          id: uid(),
          concurso_id: prev.concursos[0]?.id ?? null,
          nome: discNome.trim(),
          cor: DISCIPLINA_COLORS[prev.disciplinas.length % DISCIPLINA_COLORS.length],
          peso_horas: Number(discPeso) || 1,
          ordem: prev.disciplinas.length,
        },
      ],
    }));
    setDiscNome(''); setDiscPeso('1'); setShowNewDisc(false);
  }

  function addTopico(disciplinaId: string) {
    if (!topicName.trim()) return;
    update((prev) => ({
      ...prev,
      topicos: [...prev.topicos, {
        id: uid(), disciplina_id: disciplinaId, nome: topicName.trim(),
        teoria_lida: false, resumo_feito: false, revisao1_feita: false, revisao2_feita: false, revisao3_feita: false,
      }],
    }));
    setTopicName('');
    // keep modal open? no — close
    setNewTopicBy(null);
  }

  function importTopicos(disciplinaId: string, names: string[]) {
    if (names.length === 0) return;
    update((prev) => ({
      ...prev,
      topicos: [
        ...prev.topicos,
        ...names.map((nome) => ({
          id: uid(), disciplina_id: disciplinaId, nome,
          teoria_lida: false, resumo_feito: false,
          revisao1_feita: false, revisao2_feita: false, revisao3_feita: false,
        })),
      ],
    }));
    setBulkText('');
    setBulkFor(null);
  }

  function toggleTopico(topicoId: string, field: keyof Topico) {
    update((prev) => ({
      ...prev,
      topicos: prev.topicos.map((t) => (t.id === topicoId ? { ...t, [field]: !t[field] } : t)),
    }));
  }

  function deleteDisciplina(d: Disciplina) {
    if (!confirm(`Excluir "${d.nome}" e todos os seus tópicos, sessões e registros?`)) return;
    update((prev) => ({
      ...prev,
      disciplinas: prev.disciplinas.filter((x) => x.id !== d.id),
      topicos: prev.topicos.filter((t) => t.disciplina_id !== d.id),
      sessoes: prev.sessoes.filter((s) => s.disciplina_id !== d.id),
      blocos: prev.blocos.filter((b) => b.disciplina_id !== d.id),
      baterias: prev.baterias.filter((b) => b.disciplina_id !== d.id),
      revisoes: prev.revisoes.filter((r) => r.disciplina_id !== d.id),
      erros: prev.erros.filter((e) => e.disciplina_id !== d.id),
    }));
  }

  function deleteTopico(t: Topico) {
    if (!confirm(`Excluir o tópico "${t.nome}"?`)) return;
    update((prev) => ({ ...prev, topicos: prev.topicos.filter((x) => x.id !== t.id) }));
  }

  const checkItems: { field: keyof Topico; label: string }[] = [
    { field: 'teoria_lida', label: 'Teoria' },
    { field: 'resumo_feito', label: 'Resumo' },
    { field: 'revisao1_feita', label: 'R1' },
    { field: 'revisao2_feita', label: 'R2' },
    { field: 'revisao3_feita', label: 'R3' },
  ];

  const importModal = (
    <Modal open={showImport} onClose={() => setShowImport(false)} title="Importar disciplinas e tópicos (CSV)">
      <div className="space-y-4">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Formato esperado: <code className="text-xs">Disciplina;Tópico;Teoria;Resumo;R1;R2;R3</code>.
          Disciplinas e tópicos existentes são reaproveitados, e as marcações Sim/Não atualizam os já cadastrados.
        </p>
        <input
          ref={importFileRef}
          type="file"
          accept=".csv,text/csv,text/plain"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              const reader = new FileReader();
              reader.onload = () => setImportText(String(reader.result ?? ''));
              reader.readAsText(file, 'utf-8');
            }
            e.target.value = '';
          }}
        />
        <button onClick={() => importFileRef.current?.click()} className="btn-secondary w-full">
          <Upload className="w-4 h-4" /> Escolher arquivo CSV
        </button>
        <div>
          <label className="label">…ou cole o CSV aqui</label>
          <textarea
            className="input min-h-[140px] font-mono text-xs"
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={'Disciplina;Tópico;Teoria;Resumo;R1;R2;R3\nPortuguês;Crase;Sim;Não;Não;Não;Não'}
          />
        </div>
        {importPreview && (
          <p className="text-xs text-slate-400 dark:text-slate-500">
            {importPreview.novasDisciplinas} disciplina(s) nova(s) · {importPreview.novosTopicos} tópico(s) novo(s) · {importPreview.topicosAtualizados} tópico(s) atualizado(s)
          </p>
        )}
        <button onClick={confirmImport} className="btn-primary w-full" disabled={!importText.trim()}>
          Importar
        </button>
      </div>
    </Modal>
  );

  if (data.concursos.length === 0 && data.disciplinas.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Edital Verticalizado</h1>
        <div className="card p-8">
          <EmptyState icon={<School className="w-8 h-8" />} title="Nenhum concurso cadastrado"
            description="Cadastre um concurso e as disciplinas do edital para organizar seus estudos." />
          <div className="flex flex-wrap justify-center gap-3 mt-4">
            <button onClick={() => setShowNewConc(true)} className="btn-primary"><School className="w-4 h-4" /> Cadastrar Concurso</button>
            <button onClick={() => setShowNewDisc(true)} className="btn-secondary"><Plus className="w-4 h-4" /> Nova Disciplina</button>
            <button onClick={() => setShowImport(true)} className="btn-secondary"><Upload className="w-4 h-4" /> Importar CSV</button>
          </div>
        </div>
        <Modal open={showNewConc} onClose={() => { setShowNewConc(false); setEditConcId(null); }} title="Novo concurso">
          <ConcursoForm concNome={concNome} setConcNome={setConcNome} concOrgao={concOrgao} setConcOrgao={setConcOrgao}
            concData={concData} setConcData={setConcData} onSubmit={addConcurso} />
        </Modal>
        <Modal open={showNewDisc} onClose={() => setShowNewDisc(false)} title="Nova disciplina">
          <DisciplinaForm discNome={discNome} setDiscNome={setDiscNome} discPeso={discPeso} setDiscPeso={setDiscPeso} onSubmit={addDisciplina} />
        </Modal>
        {importModal}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Edital Verticalizado</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {edital.total > 0 ? `${edital.pct}% concluído (${edital.done}/${edital.total} tópicos com teoria lida)` : 'Nenhum tópico cadastrado ainda'}
          </p>
          {edital.total > 0 && <ProgressBar pct={edital.pct} className="mt-2 max-w-sm" />}
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={exportCSV} className="btn-secondary" disabled={data.disciplinas.length === 0}
            title="Exportar disciplinas e tópicos em CSV">
            <Download className="w-4 h-4" /> Exportar CSV
          </button>
          <button onClick={() => setShowImport(true)} className="btn-secondary" title="Importar disciplinas e tópicos de um CSV">
            <Upload className="w-4 h-4" /> Importar CSV
          </button>
          <button onClick={() => setShowNewConc(true)} className="btn-secondary"><School className="w-4 h-4" /> Concurso</button>
          <button onClick={() => setShowNewDisc(true)} className="btn-primary"><Plus className="w-4 h-4" /> Nova Disciplina</button>
        </div>
      </div>

      {/* Concursos */}
      {data.concursos.map((c) => (
        <div key={c.id} className="card p-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400">
            <School className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <p className="font-semibold text-slate-800 dark:text-slate-100">{c.nome}</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {c.orgao || 'Órgão não informado'}
              {c.data_prova && ` · Prova: ${c.data_prova.split('-').reverse().join('/')}`}
            </p>
          </div>
          <button
            onClick={() => openEditConcurso(c)}
            className="p-2 rounded-lg text-slate-400 hover:text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors"
            title="Editar concurso"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            onClick={() => { if (confirm(`Excluir o concurso "${c.nome}"?`)) update((prev) => ({ ...prev, concursos: prev.concursos.filter((x) => x.id !== c.id) })); }}
            className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
            title="Excluir concurso"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ))}

      {/* Disciplinas com tópicos */}
      <div className="space-y-4">
        {data.disciplinas.length === 0 && (
          <div className="card p-8">
            <EmptyState icon={<Layers className="w-8 h-8" />} title="Nenhuma disciplina"
              description="Crie disciplinas como Português, Direito Constitucional, etc." />
          </div>
        )}
        {data.disciplinas
          .slice()
          .sort((a, b) => a.ordem - b.ordem)
          .map((d) => {
            const prog = disciplinaProgress(data, d.id);
            const tops = data.topicos.filter((t) => t.disciplina_id === d.id);
            const isOpen = expanded.includes(d.id);
            return (
              <div key={d.id} className="card overflow-hidden">
                <button
                  onClick={() => setExpanded((prev) => (isOpen ? prev.filter((x) => x !== d.id) : [...prev, d.id]))}
                  className="w-full flex items-center gap-3 p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors text-left"
                >
                  {isOpen ? <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" /> : <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />}
                  <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: d.cor }} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">{d.nome}</p>
                      <span className="text-sm font-medium text-slate-500 dark:text-slate-400 shrink-0">{prog.pct}%</span>
                    </div>
                    <ProgressBar pct={prog.pct} color={d.cor} className="mt-2" />
                    <p className="text-xs text-slate-400 mt-1">{prog.done}/{prog.total} tópicos · peso no ciclo: {d.peso_horas}h</p>
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-slate-200 dark:border-slate-800 p-4 space-y-2">
                    {tops.length === 0 && (
                      <p className="text-sm text-slate-400 dark:text-slate-500 py-2">Nenhum tópico cadastrado nesta disciplina.</p>
                    )}
                    {tops.map((t) => (
                      <div key={t.id} className="group flex flex-col md:flex-row md:items-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                        <p className="flex-1 text-sm font-medium text-slate-700 dark:text-slate-200">{t.nome}</p>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {checkItems.map((ci) => {
                            const active = t[ci.field] as boolean;
                            return (
                              <button
                                key={ci.field}
                                onClick={() => toggleTopico(t.id, ci.field)}
                                title={ci.label}
                                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                                  active
                                    ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-slate-200/70 dark:bg-slate-700/60 text-slate-500 dark:text-slate-400 hover:bg-slate-300 dark:hover:bg-slate-600'
                                }`}
                              >
                                {ci.label}
                              </button>
                            );
                          })}
                          <button
                            onClick={() => setEditTopico({ ...t })}
                            className="p-1.5 rounded-lg text-slate-300 dark:text-slate-600 hover:text-indigo-500 transition-colors opacity-0 group-hover:opacity-100"
                            title="Editar tópico"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => deleteTopico(t)}
                            className="p-1.5 rounded-lg text-slate-300 dark:text-slate-600 hover:text-rose-500 transition-colors opacity-0 group-hover:opacity-100"
                            title="Excluir tópico"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-4">
                        <button onClick={() => setNewTopicBy(d.id)} className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1">
                          <Plus className="w-4 h-4" /> Adicionar tópico
                        </button>
                        <button onClick={() => { setBulkFor(d.id); setBulkText(''); }}
                          className="text-sm text-slate-500 dark:text-slate-400 hover:text-indigo-500 hover:underline flex items-center gap-1">
                          <ClipboardPaste className="w-4 h-4" /> Colar lista
                        </button>
                      </div>
                      <button onClick={() => deleteDisciplina(d)} className="text-sm text-slate-400 hover:text-rose-500 flex items-center gap-1">
                        <Trash2 className="w-4 h-4" /> Excluir disciplina
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
      </div>

      <Modal open={showNewConc} onClose={() => { setShowNewConc(false); setEditConcId(null); }} title={editConcId ? 'Editar concurso' : 'Novo concurso'}>
        <ConcursoForm concNome={concNome} setConcNome={setConcNome} concOrgao={concOrgao} setConcOrgao={setConcOrgao}
          concData={concData} setConcData={setConcData} onSubmit={editConcId ? saveConcurso : addConcurso}
          submitLabel={editConcId ? 'Salvar alterações' : 'Salvar concurso'} />
      </Modal>
      <Modal open={showNewDisc} onClose={() => setShowNewDisc(false)} title="Nova disciplina">
        <DisciplinaForm discNome={discNome} setDiscNome={setDiscNome} discPeso={discPeso} setDiscPeso={setDiscPeso} onSubmit={addDisciplina} />
      </Modal>
      <Modal open={newTopicBy !== null} onClose={() => setNewTopicBy(null)} title="Novo tópico">
        <div className="space-y-4">
          <div>
            <label className="label">Nome do tópico</label>
            <input className="input" value={topicName} onChange={(e) => setTopicName(e.target.value)}
              placeholder="Ex: Crase — uso e proibições" autoFocus
              onKeyDown={(e) => { if (e.key === 'Enter' && newTopicBy) addTopico(newTopicBy); }} />
          </div>
          <button onClick={() => newTopicBy && addTopico(newTopicBy)} className="btn-primary w-full">Adicionar tópico</button>
        </div>
      </Modal>

      <Modal open={editTopico !== null} onClose={() => setEditTopico(null)} title="Editar tópico">
        {editTopico && (
          <div className="space-y-4">
            <div>
              <label className="label">Nome do tópico</label>
              <input className="input" value={editTopico.nome}
                onChange={(e) => setEditTopico({ ...editTopico, nome: e.target.value })} autoFocus
                onKeyDown={(e) => { if (e.key === 'Enter') saveTopico(); }} />
            </div>
            <button onClick={saveTopico} className="btn-primary w-full" disabled={!editTopico.nome.trim()}>Salvar alterações</button>
          </div>
        )}
      </Modal>

      <Modal open={bulkFor !== null} onClose={() => setBulkFor(null)} title="Criar tópicos a partir de texto">
        <div className="space-y-4">
          <div>
            <label className="label">
              Tópicos de {bulkDisc?.nome ?? 'disciplina'} — um por linha
            </label>
            <textarea
              className="input min-h-[180px] font-mono text-xs"
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={"Cole aqui. Numeração e marcadores são removidos automaticamente.\n\nEx:\n1. Interpretação de texto\n2. Crase\n- Concordância verbal"}
              autoFocus
            />
          </div>
          <p className="text-xs text-slate-400 dark:text-slate-500">
            {bulkParsed.length} {bulkParsed.length === 1 ? 'linha detectada' : 'linhas detectadas'} · {bulkNew.length} {bulkNew.length === 1 ? 'tópico novo' : 'tópicos novos'}
            {bulkParsed.length > bulkNew.length && ` · ${bulkParsed.length - bulkNew.length} duplicado(s) ignorado(s)`}
          </p>
          <button onClick={() => bulkFor && importTopicos(bulkFor, bulkNew)} className="btn-primary w-full" disabled={bulkNew.length === 0}>
            Adicionar {bulkNew.length} {bulkNew.length === 1 ? 'tópico' : 'tópicos'}
          </button>
        </div>
      </Modal>

      {importModal}
    </div>
  );
}

function ConcursoForm(props: {
  concNome: string; setConcNome: (v: string) => void;
  concOrgao: string; setConcOrgao: (v: string) => void;
  concData: string; setConcData: (v: string) => void;
  onSubmit: () => void;
  submitLabel?: string;
}) {
  return (
    <div className="space-y-4">
      <div>
        <label className="label">Nome do concurso *</label>
        <input className="input" value={props.concNome} onChange={(e) => props.setConcNome(e.target.value)}
          placeholder="Ex: Concurso Analista de TI" autoFocus />
      </div>
      <div>
        <label className="label">Órgão</label>
        <input className="input" value={props.concOrgao} onChange={(e) => props.setConcOrgao(e.target.value)}
          placeholder="Ex: Tribunal de Justiça" />
      </div>
      <div>
        <label className="label">Data da prova</label>
        <input type="date" className="input" value={props.concData} onChange={(e) => props.setConcData(e.target.value)} />
      </div>
      <button onClick={props.onSubmit} className="btn-primary w-full">{props.submitLabel ?? 'Salvar concurso'}</button>
    </div>
  );
}

function DisciplinaForm(props: {
  discNome: string; setDiscNome: (v: string) => void;
  discPeso: string; setDiscPeso: (v: string) => void;
  onSubmit: () => void;
}) {
  return (
    <div className="space-y-4">
      <div>
        <label className="label">Nome da disciplina *</label>
        <input className="input" value={props.discNome} onChange={(e) => props.setDiscNome(e.target.value)}
          placeholder="Ex: Português" autoFocus />
      </div>
      <div>
        <label className="label">Peso no ciclo (horas)</label>
        <input type="number" step="0.5" min="0.5" className="input" value={props.discPeso}
          onChange={(e) => props.setDiscPeso(e.target.value)} />
      </div>
      <button onClick={props.onSubmit} className="btn-primary w-full">Salvar disciplina</button>
    </div>
  );
}
