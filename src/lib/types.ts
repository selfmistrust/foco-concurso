export interface Concurso {
  id: string;
  nome: string;
  orgao: string;
  data_prova: string | null;
}

export interface Disciplina {
  id: string;
  concurso_id: string | null;
  nome: string;
  cor: string;
  peso_horas: number;
  ordem: number;
}

export interface Topico {
  id: string;
  disciplina_id: string;
  nome: string;
  teoria_lida: boolean;
  resumo_feito: boolean;
  revisao1_feita: boolean;
  revisao2_feita: boolean;
  revisao3_feita: boolean;
  anotacoes: string;
}

export interface SessaoEstudo {
  id: string;
  disciplina_id: string | null;
  topico_id: string | null;
  duracao_seg: number;
  modo: 'livre' | 'pomodoro' | 'ciclo';
  data: string;
}

export interface BlocoCiclo {
  id: string;
  disciplina_id: string;
  horas: number;
  ordem: number;
}

export interface BateriaQuestoes {
  id: string;
  disciplina_id: string;
  topico_id: string | null;
  banca: string;
  total: number;
  acertos: number;
  data: string;
}

export interface Simulado {
  id: string;
  concurso_id: string | null;
  disciplina_id: string | null;
  topico_id: string | null;
  nome: string;
  total_questoes: number;
  acertos: number;
  tempo_min: number;
  data: string;
}

export interface Revisao {
  id: string;
  disciplina_id: string | null;
  topico_id: string | null;
  descricao: string;
  tipo: string;
  data_programada: string;
  concluida: boolean;
  concluida_em: string | null;
}

export interface Erro {
  id: string;
  disciplina_id: string | null;
  topico_id: string | null;
  enunciado: string;
  motivo: string;
  pulo_gato: string;
  tags: string;
  data: string;
}

export interface AppData {
  concursos: Concurso[];
  disciplinas: Disciplina[];
  topicos: Topico[];
  sessoes: SessaoEstudo[];
  blocos: BlocoCiclo[];
  baterias: BateriaQuestoes[];
  simulados: Simulado[];
  revisoes: Revisao[];
  erros: Erro[];
}

export const DISCIPLINA_COLORS = [
  '#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444',
  '#ec4899', '#8b5cf6', '#14b8a6', '#f97316', '#64748b',
];

export const BANCAS = ['Cebraspe', 'FGV', 'FCC', 'Vunesp', 'Instituto Access', 'Consulplan', 'IDIB', 'Outra'];

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysISO(days: number, from?: string): string {
  const d = from ? new Date(from + 'T12:00:00') : new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function formatDateBR(iso: string): string {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function formatSeconds(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h === 0) return `${m}min`;
  return `${h}h ${m.toString().padStart(2, '0')}min`;
}

export function formatClock(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return [h, m, s].map((v) => v.toString().padStart(2, '0')).join(':');
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}
