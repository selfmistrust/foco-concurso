import { useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Bold, Check, ChevronDown, ChevronRight, ClipboardPaste, Code, Download, Heading2, Italic,
  Layers, Link, List, NotebookPen, Pencil,
  Plus, Quote, School, Strikethrough, Trash2, Upload,
} from 'lucide-react';
import { AppData, Concurso, Disciplina, DISCIPLINA_COLORS, Topico, uid } from '@/lib/types';
import { disciplinaProgress, overallEditalProgress } from '@/lib/stats';
import { downloadText, editalToCSV, importEditalCSV } from '@/lib/csv';
import { ConfirmModal, Modal, ProgressBar, EmptyState, Select } from '@/components/ui';
import { RichText } from '@/components/RichText';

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

  // Edição de concurso, disciplina e tópico
  const [editConcId, setEditConcId] = useState<string | null>(null);
  const [editDiscId, setEditDiscId] = useState<string | null>(null);
  const [editTopico, setEditTopico] = useState<Topico | null>(null);
  const [notesTopicId, setNotesTopicId] = useState<string | null>(null);
  const [notesEditing, setNotesEditing] = useState(false);
  const notesTextareaRef = useRef<HTMLTextAreaElement>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [pendingDelete, setPendingDelete] = useState<{ kind: 'disciplina' | 'topico' | 'concurso'; item: Disciplina | Topico | Concurso } | null>(null);

  const [concNome, setConcNome] = useState('');
  const [concOrgao, setConcOrgao] = useState('');
  const [concData, setConcData] = useState('');
  const [discNome, setDiscNome] = useState('');
  const [discPeso, setDiscPeso] = useState('1');
  const [discCor, setDiscCor] = useState(DISCIPLINA_COLORS[0]);
  const [discConcursoId, setDiscConcursoId] = useState('');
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

  function openNotes(t: Topico) {
    setNotesTopicId(t.id);
    setNotesDraft(t.anotacoes ?? '');
    // Topics without notes open straight in edit mode; topics with notes open in read mode.
    setNotesEditing(!(t.anotacoes ?? '').trim());
  }

  function closeNotes() {
    setNotesTopicId(null);
    setNotesEditing(false);
  }

  function saveNotes() {
    if (!notesTopicId) return;
    update((prev) => ({
      ...prev,
      topicos: prev.topicos.map((t) => (t.id === notesTopicId ? { ...t, anotacoes: notesDraft } : t)),
    }));
    setNotesEditing(false);
  }

  type FormatKind = 'bold' | 'italic' | 'strike' | 'code' | 'link' | 'h2' | 'list' | 'quote';

  function applyFormat(kind: FormatKind) {
    const ta = notesTextareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart ?? notesDraft.length;
    const end = ta.selectionEnd ?? start;
    if (kind === 'h2' || kind === 'list' || kind === 'quote') {
      const prefix = kind === 'h2' ? '## ' : kind === 'list' ? '- ' : '> ';
      const lineStart = notesDraft.lastIndexOf('\n', start - 1) + 1;
      setNotesDraft(notesDraft.slice(0, lineStart) + prefix + notesDraft.slice(lineStart));
      requestAnimationFrame(() => {
        ta.focus();
        const pos = lineStart + prefix.length + (end - start);
        ta.setSelectionRange(pos, pos);
      });
      return;
    }
    const defaults: Record<string, string> = {
      bold: 'negrito', italic: 'itálico', strike: 'tachado', code: 'código', link: 'texto',
    };
    const selected = notesDraft.slice(start, end) || defaults[kind];
    const marker = kind === 'bold' ? '**' : kind === 'italic' ? '*' : kind === 'strike' ? '~~' : kind === 'code' ? '`' : '';
    const replacement = kind === 'link' ? `[${selected}](https://)` : `${marker}${selected}${marker}`;
    setNotesDraft(notesDraft.slice(0, start) + replacement + notesDraft.slice(end));
    const innerStart = start + (kind === 'link' ? 1 : marker.length);
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(innerStart, innerStart + selected.length);
    });
  }

  function formatButton(kind: FormatKind, title: string, icon: ReactNode) {
    return (
      <button
        key={kind}
        type="button"
        title={title}
        aria-label={title}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => applyFormat(kind)}
        className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-700 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
      >
        {icon}
      </button>
    );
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

  function openNewDisciplina() {
    setEditDiscId(null);
    setDiscNome('');
    setDiscPeso('1');
    setDiscCor(DISCIPLINA_COLORS[data.disciplinas.length % DISCIPLINA_COLORS.length]);
    setDiscConcursoId(data.concursos[0]?.id ?? '');
    setShowNewDisc(true);
  }

  function openEditDisciplina(d: Disciplina) {
    setEditDiscId(d.id);
    setDiscNome(d.nome);
    setDiscPeso(String(d.peso_horas));
    setDiscCor(d.cor);
    setDiscConcursoId(d.concurso_id ?? '');
    setShowNewDisc(true);
  }

  function closeDisciplina() {
    setShowNewDisc(false);
    setEditDiscId(null);
  }

  function saveDisciplina() {
    if (!discNome.trim()) return;
    const nome = discNome.trim();
    const peso = Math.max(0.5, Number(discPeso) || 1);
    if (editDiscId) {
      update((prev) => ({
        ...prev,
        disciplinas: prev.disciplinas.map((d) =>
          d.id === editDiscId
            ? { ...d, nome, peso_horas: peso, cor: discCor, concurso_id: discConcursoId || null }
            : d,
        ),
      }));
    } else {
      update((prev) => ({
        ...prev,
        disciplinas: [
          ...prev.disciplinas,
          {
            id: uid(),
            concurso_id: discConcursoId || prev.concursos[0]?.id || null,
            nome,
            cor: discCor,
            peso_horas: peso,
            ordem: prev.disciplinas.length,
          },
        ],
      }));
    }
    setDiscNome(''); setDiscPeso('1'); setEditDiscId(null); setShowNewDisc(false);
  }

  function addTopico(disciplinaId: string) {
    if (!topicName.trim()) return;
    update((prev) => ({
      ...prev,
      topicos: [...prev.topicos, {
        id: uid(), disciplina_id: disciplinaId, nome: topicName.trim(),
        teoria_lida: false, resumo_feito: false, revisao1_feita: false, revisao2_feita: false, revisao3_feita: false, anotacoes: '',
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
          anotacoes: '',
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
    update((prev) => ({ ...prev, topicos: prev.topicos.filter((x) => x.id !== t.id) }));
  }

  function confirmPendingDelete() {
    if (!pendingDelete) return;
    if (pendingDelete.kind === 'disciplina') {
      deleteDisciplina(pendingDelete.item as Disciplina);
    } else if (pendingDelete.kind === 'topico') {
      deleteTopico(pendingDelete.item as Topico);
    } else {
      const c = pendingDelete.item as Concurso;
      update((prev) => ({ ...prev, concursos: prev.concursos.filter((x) => x.id !== c.id) }));
    }
    setPendingDelete(null);
  }

  const pendingTitle = pendingDelete?.kind === 'topico'
    ? 'Excluir tópico'
    : pendingDelete?.kind === 'concurso'
      ? 'Excluir concurso'
      : 'Excluir disciplina';
  const pendingMessage = !pendingDelete
    ? ''
    : pendingDelete.kind === 'disciplina'
      ? `Excluir "${(pendingDelete.item as Disciplina).nome}" e todos os seus tópicos, sessões e registros?`
      : pendingDelete.kind === 'topico'
        ? `Excluir o tópico "${(pendingDelete.item as Topico).nome}"?`
        : `Excluir o concurso "${(pendingDelete.item as Concurso).nome}"?`;

  const notesTopic = notesTopicId ? data.topicos.find((t) => t.id === notesTopicId) ?? null : null;
  const notesDisciplina = notesTopic ? data.disciplinas.find((d) => d.id === notesTopic.disciplina_id) : undefined;
  const savedNotes = notesTopic?.anotacoes ?? '';

  const importModal = (
    <Modal open={showImport} onClose={() => setShowImport(false)} title="Importar disciplinas e tópicos (CSV)" wide tone="emerald"
      description="Disciplinas existentes são reaproveitadas; marcações Sim/Não atualizam os tópicos já cadastrados"
      icon={<Upload className="w-5 h-5" />}>
      <div className="space-y-4">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Formato esperado: <code className="text-xs">Disciplina;Tópico;Teoria;Resumo;R1;R2;R3</code>.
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
            <button onClick={openNewDisciplina} className="btn-secondary"><Plus className="w-4 h-4" /> Nova Disciplina</button>
            <button onClick={() => setShowImport(true)} className="btn-secondary"><Upload className="w-4 h-4" /> Importar CSV</button>
          </div>
        </div>
        <Modal open={showNewConc} onClose={() => { setShowNewConc(false); setEditConcId(null); }} title="Novo concurso"
          description="Nome, órgão e a data da prova"
          tone="indigo" icon={<School className="w-5 h-5" />}>
          <ConcursoForm concNome={concNome} setConcNome={setConcNome} concOrgao={concOrgao} setConcOrgao={setConcOrgao}
            concData={concData} setConcData={setConcData} onSubmit={addConcurso} />
        </Modal>
        <Modal open={showNewDisc} onClose={closeDisciplina} title={editDiscId ? 'Editar disciplina' : 'Nova disciplina'}
          description="Nome, peso no ciclo (horas), cor e concurso vinculado"
          icon={<Layers className="w-5 h-5" />}>
          <DisciplinaForm discNome={discNome} setDiscNome={setDiscNome} discPeso={discPeso} setDiscPeso={setDiscPeso}
            discCor={discCor} setDiscCor={setDiscCor} discConcursoId={discConcursoId} setDiscConcursoId={setDiscConcursoId}
            concursos={data.concursos} onSubmit={saveDisciplina}
            submitLabel={editDiscId ? 'Salvar alterações' : 'Salvar disciplina'} />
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
          <button onClick={openNewDisciplina} className="btn-primary"><Plus className="w-4 h-4" /> Nova Disciplina</button>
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
            onClick={() => setPendingDelete({ kind: 'concurso', item: c })}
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
                <div
                  onClick={() => setExpanded((prev) => (isOpen ? prev.filter((x) => x !== d.id) : [...prev, d.id]))}
                  className="w-full flex items-center gap-3 p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors text-left cursor-pointer"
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
                  <button
                    onClick={(e) => { e.stopPropagation(); openEditDisciplina(d); }}
                    className="p-2 rounded-lg text-slate-400 hover:text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors shrink-0"
                    title="Editar disciplina (nome, horas, cor)"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>

                {isOpen && (
                  <div className="border-t border-slate-200 dark:border-slate-800 p-4 space-y-2">
                    {tops.length === 0 && (
                      <p className="text-sm text-slate-400 dark:text-slate-500 py-2">Nenhum tópico cadastrado nesta disciplina.</p>
                    )}
                    {tops.map((t) => {
                      const hasNotes = (t.anotacoes ?? '').trim().length > 0;
                      return (
                        <div key={t.id} className="group rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openNotes(t)}
                              title="Abrir anotações"
                              className="flex-1 min-w-0 flex items-center gap-1.5 text-left text-sm font-medium text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                            >
                              <span className="truncate">{t.nome}</span>
                              {hasNotes && <NotebookPen className="w-4 h-4 text-amber-500 shrink-0" />}
                            </button>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={t.teoria_lida}
                            aria-label={`Teoria: ${t.teoria_lida ? 'concluído' : 'pendente'}`}
                            onClick={() => toggleTopico(t.id, 'teoria_lida')}
                            title={`Teoria — ${t.teoria_lida ? 'concluído' : 'pendente'}`}
                            className={`p-1.5 rounded-lg transition-all active:scale-90 ${
                              t.teoria_lida
                                ? 'bg-emerald-100 dark:bg-emerald-900/50'
                                : 'hover:bg-slate-200/80 dark:hover:bg-slate-700/70'
                            }`}
                          >
                            <span
                              className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all ${
                                t.teoria_lida
                                  ? 'bg-emerald-500 border-emerald-500 text-white'
                                  : 'border-slate-300 dark:border-slate-600 bg-white/70 dark:bg-slate-800 text-transparent'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" strokeWidth={3.5} />
                            </span>
                          </button>
                          <button
                            onClick={() => setEditTopico({ ...t })}
                            className="p-1.5 rounded-lg text-slate-300 dark:text-slate-600 hover:text-indigo-500 transition-colors opacity-0 group-hover:opacity-100"
                            title="Editar tópico"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setPendingDelete({ kind: 'topico', item: t })}
                            className="p-1.5 rounded-lg text-slate-300 dark:text-slate-600 hover:text-rose-500 transition-colors opacity-0 group-hover:opacity-100"
                            title="Excluir tópico"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          </div>
                          </div>
                        </div>
                      );
                    })}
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
                      <div className="flex items-center gap-4">
                        <button onClick={() => openEditDisciplina(d)} className="text-sm text-slate-400 hover:text-indigo-500 flex items-center gap-1">
                          <Pencil className="w-4 h-4" /> Editar disciplina
                        </button>
                        <button onClick={() => setPendingDelete({ kind: 'disciplina', item: d })} className="text-sm text-slate-400 hover:text-rose-500 flex items-center gap-1">
                          <Trash2 className="w-4 h-4" /> Excluir disciplina
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
      </div>

      <Modal open={showNewConc} onClose={() => { setShowNewConc(false); setEditConcId(null); }} title={editConcId ? 'Editar concurso' : 'Novo concurso'}
        description="Nome, órgão e a data da prova"
        tone="indigo" icon={<School className="w-5 h-5" />}>
        <ConcursoForm concNome={concNome} setConcNome={setConcNome} concOrgao={concOrgao} setConcOrgao={setConcOrgao}
          concData={concData} setConcData={setConcData} onSubmit={editConcId ? saveConcurso : addConcurso}
          submitLabel={editConcId ? 'Salvar alterações' : 'Salvar concurso'} />
      </Modal>
      <Modal open={showNewDisc} onClose={closeDisciplina} title={editDiscId ? 'Editar disciplina' : 'Nova disciplina'}
        description="Nome, peso no ciclo (horas), cor e concurso vinculado"
        icon={<Layers className="w-5 h-5" />}>
        <DisciplinaForm discNome={discNome} setDiscNome={setDiscNome} discPeso={discPeso} setDiscPeso={setDiscPeso}
          discCor={discCor} setDiscCor={setDiscCor} discConcursoId={discConcursoId} setDiscConcursoId={setDiscConcursoId}
          concursos={data.concursos} onSubmit={saveDisciplina}
          submitLabel={editDiscId ? 'Salvar alterações' : 'Salvar disciplina'} />
      </Modal>
      <Modal open={newTopicBy !== null} onClose={() => setNewTopicBy(null)} title="Novo tópico"
        description="Um tópico por vez — para vários de uma vez, use Colar lista"
        tone="sky" icon={<Plus className="w-5 h-5" />}>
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

      <Modal open={editTopico !== null} onClose={() => setEditTopico(null)} title="Editar tópico"
        description="Renomear o tópico"
        tone="sky" icon={<Pencil className="w-5 h-5" />}>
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

      <Modal open={bulkFor !== null} onClose={() => setBulkFor(null)} title="Criar tópicos a partir de texto" tone="sky"
        description="Numeração e marcadores são removidos automaticamente; duplicados são ignorados"
        icon={<ClipboardPaste className="w-5 h-5" />}>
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

      <Modal
        open={notesTopicId !== null}
        onClose={closeNotes}
        title={notesTopic?.nome ?? 'Anotações'}
        description={notesDisciplina ? `Anotações · ${notesDisciplina.nome}` : 'Anotações do tópico'}
        tone="amber" extraWide
        icon={<NotebookPen className="w-5 h-5" />}
      >
        {notesEditing ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-1.5">
              {formatButton('bold', 'Negrito (Ctrl+B)', <Bold className="w-4 h-4" />)}
              {formatButton('italic', 'Itálico (Ctrl+I)', <Italic className="w-4 h-4" />)}
              {formatButton('strike', 'Tachado', <Strikethrough className="w-4 h-4" />)}
              {formatButton('code', 'Código', <Code className="w-4 h-4" />)}
              {formatButton('link', 'Link', <Link className="w-4 h-4" />)}
              <span className="mx-1 h-5 w-px bg-slate-200 dark:bg-slate-700" />
              {formatButton('h2', 'Título', <Heading2 className="w-4 h-4" />)}
              {formatButton('list', 'Lista', <List className="w-4 h-4" />)}
              {formatButton('quote', 'Citação', <Quote className="w-4 h-4" />)}
            </div>
            <textarea
              ref={notesTextareaRef}
              className="input min-h-[260px] leading-relaxed"
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              onKeyDown={(e) => {
                const mod = e.ctrlKey || e.metaKey;
                if (mod && e.key.toLowerCase() === 'b') { e.preventDefault(); applyFormat('bold'); }
                else if (mod && e.key.toLowerCase() === 'i') { e.preventDefault(); applyFormat('italic'); }
              }}
              placeholder="Escreva aqui... Use a barra acima para negrito, itálico, títulos e listas."
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => { setNotesDraft(savedNotes); setNotesEditing(false); }} className="btn-secondary">Cancelar</button>
              <button type="button" onClick={saveNotes} className="btn-primary">Salvar anotação</button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {savedNotes.trim() ? (
              <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-5">
                <RichText text={savedNotes} className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed" />
              </div>
            ) : (
              <p className="text-sm text-slate-400 dark:text-slate-500 text-center py-8">Nenhuma anotação ainda para este tópico.</p>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={closeNotes} className="btn-secondary">Fechar</button>
              <button type="button" onClick={() => setNotesEditing(true)} className="btn-primary">
                <Pencil className="w-4 h-4" /> {savedNotes.trim() ? 'Editar anotação' : 'Escrever anotação'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {importModal}

      <ConfirmModal
        open={pendingDelete !== null}
        title={pendingTitle}
        message={pendingMessage}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmPendingDelete}
      />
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
  discCor: string; setDiscCor: (v: string) => void;
  discConcursoId: string; setDiscConcursoId: (v: string) => void;
  concursos: Concurso[];
  onSubmit: () => void;
  submitLabel?: string;
}) {
  return (
    <div className="space-y-4">
      <div>
        <label className="label">Nome da disciplina *</label>
        <input className="input" value={props.discNome} onChange={(e) => props.setDiscNome(e.target.value)}
          placeholder="Ex: Português" autoFocus />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Peso no ciclo (horas)</label>
          <input type="number" step="0.5" min="0.5" className="input" value={props.discPeso}
            onChange={(e) => props.setDiscPeso(e.target.value)} />
        </div>
        <div>
          <label className="label">Concurso</label>
          <Select value={props.discConcursoId} onChange={(e) => props.setDiscConcursoId(e.target.value)}>
            <option value="">Nenhum concurso</option>
            {props.concursos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </Select>
        </div>
      </div>
      <div>
        <label className="label">Cor da disciplina</label>
        <div className="flex flex-wrap items-center gap-2">
          {DISCIPLINA_COLORS.map((cor) => (
            <button
              key={cor}
              type="button"
              onClick={() => props.setDiscCor(cor)}
              title={cor}
              aria-label={`Cor ${cor}`}
              className={`w-8 h-8 rounded-full transition-transform hover:scale-110 ${
                props.discCor.toLowerCase() === cor.toLowerCase()
                  ? 'ring-2 ring-indigo-500 ring-offset-2 dark:ring-offset-slate-900'
                  : ''
              }`}
              style={{ backgroundColor: cor }}
            />
          ))}
          <label
            className="relative w-8 h-8 rounded-full border border-dashed border-slate-300 dark:border-slate-600 flex items-center justify-center cursor-pointer text-slate-400 hover:text-indigo-500 transition-colors"
            title="Cor personalizada"
          >
            <Plus className="w-4 h-4" />
            <input
              type="color"
              value={props.discCor}
              onChange={(e) => props.setDiscCor(e.target.value)}
              className="absolute inset-0 opacity-0 cursor-pointer"
              aria-label="Escolher cor personalizada"
            />
          </label>
          <span className="text-xs text-slate-400 font-mono uppercase">{props.discCor}</span>
        </div>
      </div>
      <button onClick={props.onSubmit} className="btn-primary w-full" disabled={!props.discNome.trim()}>
        {props.submitLabel ?? 'Salvar disciplina'}
      </button>
    </div>
  );
}
