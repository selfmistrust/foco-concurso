import { useState } from 'react';
import {
  AlertTriangle, Award, ClipboardList, Copy, FileQuestion, Filter, Pencil, Plus, Target, Timer, Trash2, TrendingUp, X,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { AppData, BANCAS, BateriaQuestoes, Simulado, formatDateBR, todayISO, uid } from '@/lib/types';
import { batteryStatus, sortBaterias } from '@/lib/stats';
import { planSpacedReviews } from '@/lib/reviews';
import { ConfirmModal, Modal, EmptyState, Select } from '@/components/ui';

interface Props {
  data: AppData;
  update: (fn: (prev: AppData) => AppData) => void;
}

const statusStyles = {
  good: 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300',
  warn: 'bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300',
  bad: 'bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300',
};

export function Questoes({ data, update }: Props) {
  const [tab, setTab] = useState<'baterias' | 'simulados'>('baterias');
  const [showBat, setShowBat] = useState(false);
  const [showSim, setShowSim] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{ tipo: 'bateria' | 'simulado'; id: string } | null>(null);

  // Bateria form
  const [editBatId, setEditBatId] = useState<string | null>(null);
  const [bDisc, setBDisc] = useState('');
  const [bTopico, setBTopico] = useState('');
  const [bBanca, setBBanca] = useState('Cebraspe');
  const [bTotal, setBTotal] = useState('20');
  const [bAcertos, setBAcertos] = useState('');
  const [bData, setBData] = useState(todayISO());

  // Simulado form
  const [editSimId, setEditSimId] = useState<string | null>(null);
  const [sNome, setSNome] = useState('');
  const [sTotal, setSTotal] = useState('60');
  const [sAcertos, setSAcertos] = useState('');
  const [sTempo, setSTempo] = useState('240');
  const [sDisc, setSDisc] = useState('');
  const [sTopico, setSTopico] = useState('');
  const [sData, setSData] = useState(todayISO());

  // Filtros compartilhados entre baterias e simulados
  const [filterDisc, setFilterDisc] = useState('');
  const [filterTopico, setFilterTopico] = useState('');
  const filterTopicos = data.topicos.filter((t) => t.disciplina_id === filterDisc);
  const hasFilters = Boolean(filterDisc || filterTopico);
  const matchesFilter = (disciplinaId: string | null, topicoId: string | null) =>
    (!filterDisc || disciplinaId === filterDisc) && (!filterTopico || topicoId === filterTopico);

  const baterias = sortBaterias(data.baterias.filter((b) => matchesFilter(b.disciplina_id, b.topico_id)));
  const simulados = data.simulados
    .filter((s) => matchesFilter(s.disciplina_id, s.topico_id))
    .sort((a, b) => b.data.localeCompare(a.data));

  const totalQ = baterias.reduce((a, b) => a + b.total, 0);
  const totalA = baterias.reduce((a, b) => a + b.acertos, 0);
  const pctGeral = totalQ > 0 ? Math.round((totalA / totalQ) * 100) : 0;

  const fracotes = baterias.filter((b) => b.total > 0 && b.acertos / b.total < 0.6);
  const simuladoChart = simulados
    .slice()
    .sort((a, b) => a.data.localeCompare(b.data))
    .map((s) => ({
      nome: s.nome.replace('Simulado ', 'S'),
      pct: s.total_questoes > 0 ? Math.round((s.acertos / s.total_questoes) * 100) : 0,
    }));

  function openNewBateria() {
    setEditBatId(null);
    setBDisc(''); setBTopico(''); setBBanca('Cebraspe');
    setBTotal('20'); setBAcertos(''); setBData(todayISO());
    setShowBat(true);
  }

  function openEditBateria(b: BateriaQuestoes) {
    setEditBatId(b.id);
    setBDisc(b.disciplina_id); setBTopico(b.topico_id ?? ''); setBBanca(b.banca);
    setBTotal(String(b.total)); setBAcertos(String(b.acertos)); setBData(b.data);
    setShowBat(true);
  }

  function duplicateBateria(b: BateriaQuestoes) {
    openEditBateria(b);
    setEditBatId(null);
    setBData(todayISO());
  }

  function saveBateria() {
    const total = Number(bTotal);
    const acertos = Number(bAcertos);
    if (!bDisc || !total || Number.isNaN(acertos) || acertos < 0 || acertos > total) return;
    if (editBatId) {
      update((prev) => ({
        ...prev,
        baterias: prev.baterias.map((b) =>
          b.id === editBatId
            ? { ...b, disciplina_id: bDisc, topico_id: bTopico || null, banca: bBanca, total, acertos, data: bData }
            : b,
        ),
      }));
    } else {
      const nova: BateriaQuestoes = {
        id: uid(), disciplina_id: bDisc, topico_id: bTopico || null,
        banca: bBanca, total, acertos, data: bData || todayISO(),
      };
      update((prev) => ({
        ...prev,
        baterias: [...prev.baterias, nova],
        revisoes: [...prev.revisoes, ...planSpacedReviews(prev, bDisc, bTopico || null, 'questoes')],
      }));
    }
    setEditBatId(null);
    setBDisc(''); setBTopico(''); setBAcertos('');
    setShowBat(false);
  }

  function openNewSimulado() {
    setEditSimId(null);
    setSNome(''); setSTotal('60'); setSAcertos(''); setSTempo('240');
    setSDisc(''); setSTopico(''); setSData(todayISO());
    setShowSim(true);
  }

  function openEditSimulado(s: Simulado) {
    setEditSimId(s.id);
    setSNome(s.nome); setSTotal(String(s.total_questoes)); setSAcertos(String(s.acertos));
    setSTempo(String(s.tempo_min)); setSDisc(s.disciplina_id ?? ''); setSTopico(s.topico_id ?? '');
    setSData(s.data);
    setShowSim(true);
  }

  function duplicateSimulado(s: Simulado) {
    openEditSimulado(s);
    setEditSimId(null);
    setSNome(`${s.nome} (cópia)`);
    setSData(todayISO());
  }

  function saveSimulado() {
    const total = Number(sTotal);
    const acertos = Number(sAcertos);
    if (!sNome.trim() || !total || Number.isNaN(acertos) || acertos < 0 || acertos > total) return;
    if (editSimId) {
      update((prev) => ({
        ...prev,
        simulados: prev.simulados.map((s) =>
          s.id === editSimId
            ? {
                ...s, nome: sNome.trim(), disciplina_id: sDisc || null, topico_id: sTopico || null,
                total_questoes: total, acertos, tempo_min: Number(sTempo) || 0, data: sData,
              }
            : s,
        ),
      }));
    } else {
      update((prev) => ({
        ...prev,
        simulados: [...prev.simulados, {
          id: uid(), concurso_id: prev.concursos[0]?.id ?? null,
          disciplina_id: sDisc || null, topico_id: sTopico || null,
          nome: sNome.trim(), total_questoes: total, acertos,
          tempo_min: Number(sTempo) || 0, data: sData || todayISO(),
        }],
      }));
    }
    setEditSimId(null);
    setSNome(''); setSAcertos(''); setSDisc(''); setSTopico('');
    setShowSim(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Questões & Simulados</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {totalQ > 0 ? `${totalQ.toLocaleString('pt-BR')} questões · ${pctGeral}% de acerto geral` : 'Registre baterias para acompanhar seu desempenho.'}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={openNewBateria} className="btn-primary" disabled={data.disciplinas.length === 0}>
            <Plus className="w-4 h-4" /> Bateria de questões
          </button>
          <button onClick={openNewSimulado} className="btn-secondary">
            <Plus className="w-4 h-4" /> Simulado
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="flex gap-1 bg-slate-200/60 dark:bg-slate-800/60 rounded-xl p-1 w-fit">
          {(['baterias', 'simulados'] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)}
              className={`px-4 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                tab === t ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
              }`}>
              {t === 'baterias' ? 'Baterias' : 'Simulados'}
            </button>
          ))}
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500 flex items-center gap-1.5 shrink-0">
            <Filter className="w-3.5 h-3.5" /> Filtrar por
          </span>
          <Select className="sm:min-w-52" value={filterDisc} onChange={(e) => { setFilterDisc(e.target.value); setFilterTopico(''); }}>
            <option value="">Todas as disciplinas</option>
            {data.disciplinas.map((d) => <option key={d.id} value={d.id}>{d.nome}</option>)}
          </Select>
          <Select className="sm:min-w-52" value={filterTopico} onChange={(e) => setFilterTopico(e.target.value)} disabled={!filterDisc}>
            <option value="">Todos os assuntos</option>
            {filterTopicos.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
          </Select>
          {hasFilters && (
            <button onClick={() => { setFilterDisc(''); setFilterTopico(''); }} className="btn-secondary px-3 text-xs shrink-0">
              <X className="w-3.5 h-3.5" /> Limpar
            </button>
          )}
        </div>
      </div>

      {tab === 'baterias' && (
        <div className="space-y-4">
          {/* Weak points alert */}
          {fracotes.length > 0 && (
            <div className="card p-4 border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-amber-800 dark:text-amber-200">Pontos fracos detectados</p>
                <p className="text-sm text-amber-700 dark:text-amber-300 mt-0.5">
                  {fracotes.length === 1
                    ? '1 bateria ficou abaixo de 60% de acerto. Vale revisar o conteúdo!'
                    : `${fracotes.length} baterias ficaram abaixo de 60% de acerto. Vale revisar o conteúdo!`}
                </p>
              </div>
            </div>
          )}

          {baterias.length === 0 ? (
            <div className="card p-8">
              <EmptyState icon={<FileQuestion className="w-8 h-8" />} title="Nenhuma bateria registrada"
                description="Selecione a matéria, banca, total de questões e acertos para acompanhar seu desempenho." />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {baterias.map((b) => {
                const pct = b.total > 0 ? Math.round((b.acertos / b.total) * 100) : 0;
                const status = batteryStatus(pct);
                const d = data.disciplinas.find((x) => x.id === b.disciplina_id);
                return (
                  <div key={b.id} className="card p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">{d?.nome ?? 'Disciplina'}</p>
                        <p className="text-xs text-slate-400 mt-0.5">{b.banca} · {formatDateBR(b.data)}</p>
                        {b.topico_id && <p className="text-xs text-indigo-500 dark:text-indigo-400 mt-1 truncate">{data.topicos.find((t) => t.id === b.topico_id)?.nome}</p>}
                      </div>
                      <span className={`badge ${statusStyles[status]}`}>{pct}%</span>
                    </div>
                    <div className="mt-3 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${pct}%`, backgroundColor: status === 'good' ? '#10b981' : status === 'warn' ? '#f59e0b' : '#ef4444' }} />
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <p className="text-sm text-slate-500 dark:text-slate-400">{b.acertos}/{b.total} acertos</p>
                      <div className="flex items-center gap-0.5">
                        <button onClick={() => openEditBateria(b)} title="Editar bateria"
                          className="p-1.5 rounded-lg text-slate-300 dark:text-slate-600 hover:text-indigo-500 transition-colors">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => duplicateBateria(b)} title="Duplicar bateria"
                          className="p-1.5 rounded-lg text-slate-300 dark:text-slate-600 hover:text-indigo-500 transition-colors">
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setPendingDelete({ tipo: 'bateria', id: b.id })}
                          title="Excluir bateria"
                          className="p-1.5 rounded-lg text-slate-300 dark:text-slate-600 hover:text-rose-500 transition-colors">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'simulados' && (
        <div className="space-y-4">
          {simuladoChart.length > 1 && (
            <div className="card p-5">
              <h3 className="font-semibold text-slate-800 dark:text-slate-100 mb-4 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-indigo-500" /> Evolução nos simulados (%)
              </h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={simuladoChart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-slate-200 dark:text-slate-800" />
                    <XAxis dataKey="nome" tick={{ fontSize: 12 }} stroke="currentColor" className="text-slate-400" />
                    <YAxis tick={{ fontSize: 12 }} stroke="currentColor" className="text-slate-400" domain={[0, 100]} unit="%" />
                    <Tooltip formatter={(v) => [`${v}%`, 'Aproveitamento']}
                      contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 13 }} />
                    <Bar dataKey="pct" fill="#6366f1" radius={[6, 6, 0, 0]} maxBarSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {simulados.length === 0 ? (
            <div className="card p-8">
              <EmptyState icon={<Award className="w-8 h-8" />} title="Nenhum simulado registrado"
                description="Registre simulados completos para acompanhar sua evolução ao longo do tempo." />
            </div>
          ) : (
            <div className="space-y-3">
              {simulados.map((s, i) => {
                const pct = s.total_questoes > 0 ? Math.round((s.acertos / s.total_questoes) * 100) : 0;
                const prev = simulados[i + 1];
                const prevPct = prev && prev.total_questoes > 0 ? Math.round((prev.acertos / prev.total_questoes) * 100) : null;
                const diff = prevPct !== null ? pct - prevPct : null;
                const status = batteryStatus(pct);
                return (
                  <div key={s.id} className="card p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: status === 'good' ? '#d1fae5' : status === 'warn' ? '#fef3c7' : '#fecaca' }}>
                      <Award className="w-6 h-6" style={{ color: status === 'good' ? '#059669' : status === 'warn' ? '#d97706' : '#dc2626' }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-slate-800 dark:text-slate-100">{s.nome}</p>
                      <p className="text-xs text-indigo-500 dark:text-indigo-400 mt-0.5 truncate">
                        {s.disciplina_id ? data.disciplinas.find((d) => d.id === s.disciplina_id)?.nome : 'Simulado geral'}
                        {s.topico_id ? ` · ${data.topicos.find((t) => t.id === s.topico_id)?.nome ?? ''}` : ''}
                      </p>
                      <p className="text-sm text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5">
                        <span>{formatDateBR(s.data)}</span>
                        <span className="flex items-center gap-1"><ClipboardList className="w-3.5 h-3.5" /> {s.acertos}/{s.total_questoes} ({pct}%)</span>
                        {s.tempo_min > 0 && <span className="flex items-center gap-1"><Timer className="w-3.5 h-3.5" /> {Math.floor(s.tempo_min / 60)}h{s.tempo_min % 60 > 0 ? `${s.tempo_min % 60}min` : ''}</span>}
                      </p>
                    </div>
                    {diff !== null && (
                      <span className={`badge ${diff >= 0 ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300' : 'bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300'}`}>
                        {diff >= 0 ? '+' : ''}{diff} pts vs anterior
                      </span>
                    )}
                    <div className="flex items-center gap-0.5 self-end sm:self-center">
                      <button onClick={() => openEditSimulado(s)} title="Editar simulado"
                        className="p-2 rounded-lg text-slate-300 dark:text-slate-600 hover:text-indigo-500 transition-colors">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => duplicateSimulado(s)} title="Duplicar simulado"
                        className="p-2 rounded-lg text-slate-300 dark:text-slate-600 hover:text-indigo-500 transition-colors">
                        <Copy className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setPendingDelete({ tipo: 'simulado', id: s.id })}
                        title="Excluir simulado"
                        className="p-2 rounded-lg text-slate-300 dark:text-slate-600 hover:text-rose-500 transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      <Modal open={showBat} onClose={() => { setShowBat(false); setEditBatId(null); }} title={editBatId ? 'Editar bateria de questões' : 'Nova bateria de questões'}
        description="Matéria, banca, total e acertos — gera revisões de 25/50 dias"
        tone="indigo" icon={<ClipboardList className="w-5 h-5" />}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Matéria *</label>
              <Select value={bDisc} onChange={(e) => { setBDisc(e.target.value); setBTopico(''); }}>
                <option value="">Selecione...</option>
                {data.disciplinas.map((d) => <option key={d.id} value={d.id}>{d.nome}</option>)}
              </Select>
            </div>
            <div>
              <label className="label">Tópico</label>
              <Select value={bTopico} onChange={(e) => setBTopico(e.target.value)} disabled={!bDisc}>
                <option value="">Nenhum</option>
                {data.topicos.filter((t) => t.disciplina_id === bDisc).map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Data</label>
              <input type="date" className="input" value={bData} onChange={(e) => setBData(e.target.value)} />
            </div>
            <div>
              <label className="label">Banca</label>
              <Select value={bBanca} onChange={(e) => setBBanca(e.target.value)}>
                {BANCAS.map((b) => <option key={b} value={b}>{b}</option>)}
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Total *</label>
              <input type="number" min="1" className="input" value={bTotal} onChange={(e) => setBTotal(e.target.value)} />
            </div>
            <div>
              <label className="label">Acertos *</label>
              <input type="number" min="0" className="input" value={bAcertos} onChange={(e) => setBAcertos(e.target.value)} placeholder="0" />
            </div>
          </div>
          {bAcertos !== '' && Number(bTotal) > 0 && Number(bAcertos) <= Number(bTotal) && (
            <p className="text-sm text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Target className="w-4 h-4" /> Aproveitamento: <strong>{Math.round((Number(bAcertos) / Number(bTotal)) * 100)}%</strong>
            </p>
          )}
          <button onClick={saveBateria} className="btn-primary w-full" disabled={!bDisc || !bAcertos}>
            {editBatId ? 'Salvar alterações' : 'Salvar bateria (gera revisões automáticas)'}
          </button>
        </div>
      </Modal>

      <Modal open={showSim} onClose={() => { setShowSim(false); setEditSimId(null); }} title={editSimId ? 'Editar simulado' : 'Novo simulado'}
        description="Prova completa: total de questões, acertos e tempo gasto"
        tone="violet" icon={<Award className="w-5 h-5" />}>
        <div className="space-y-4">
          <div>
            <label className="label">Nome do simulado *</label>
            <input className="input" value={sNome} onChange={(e) => setSNome(e.target.value)}
              placeholder="Ex: Simulado 4 — Geral" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label">Disciplina</label>
              <Select value={sDisc} onChange={(e) => { setSDisc(e.target.value); setSTopico(''); }}>
                <option value="">Simulado geral</option>
                {data.disciplinas.map((d) => <option key={d.id} value={d.id}>{d.nome}</option>)}
              </Select>
            </div>
            <div>
              <label className="label">Assunto</label>
              <Select value={sTopico} onChange={(e) => setSTopico(e.target.value)} disabled={!sDisc}>
                <option value="">Todos os assuntos</option>
                {data.topicos.filter((t) => t.disciplina_id === sDisc).map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="label">Total de questões *</label>
              <input type="number" min="1" className="input" value={sTotal} onChange={(e) => setSTotal(e.target.value)} />
            </div>
            <div>
              <label className="label">Acertos *</label>
              <input type="number" min="0" className="input" value={sAcertos} onChange={(e) => setSAcertos(e.target.value)} placeholder="0" />
            </div>
            <div>
              <label className="label">Tempo (min)</label>
              <input type="number" min="0" className="input" value={sTempo} onChange={(e) => setSTempo(e.target.value)} />
            </div>
            <div>
              <label className="label">Data</label>
              <input type="date" className="input" value={sData} onChange={(e) => setSData(e.target.value)} />
            </div>
          </div>
          <button onClick={saveSimulado} className="btn-primary w-full" disabled={!sNome.trim() || !sAcertos}>
            {editSimId ? 'Salvar alterações' : 'Salvar simulado'}
          </button>
        </div>
      </Modal>

      <ConfirmModal
        open={pendingDelete !== null}
        title={pendingDelete?.tipo === 'bateria' ? 'Excluir bateria' : 'Excluir simulado'}
        message={pendingDelete?.tipo === 'bateria' ? 'Excluir esta bateria de questões?' : 'Excluir este simulado?'}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return;
          if (pendingDelete.tipo === 'bateria') {
            update((prev) => ({ ...prev, baterias: prev.baterias.filter((x) => x.id !== pendingDelete.id) }));
          } else {
            update((prev) => ({ ...prev, simulados: prev.simulados.filter((x) => x.id !== pendingDelete.id) }));
          }
          setPendingDelete(null);
        }}
      />
    </div>
  );
}
