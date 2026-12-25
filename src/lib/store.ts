import {
  AppData, BateriaQuestoes, Erro, Revisao,
  SessaoEstudo, Topico, addDaysISO, uid,
} from './types';

export const EMPTY_DATA: AppData = {
  concursos: [],
  disciplinas: [],
  topicos: [],
  sessoes: [],
  blocos: [],
  baterias: [],
  simulados: [],
  revisoes: [],
  erros: [],
};

const TABLES = {
  concursos: 'concursos',
  disciplinas: 'disciplinas',
  topicos: 'topicos',
  sessoes: 'sessoes_estudo',
  blocos: 'blocos_ciclo',
  baterias: 'baterias_questoes',
  simulados: 'simulados',
  revisoes: 'revisoes',
  erros: 'erros',
} as const;

type TableName = keyof typeof TABLES;
type DataKey = keyof AppData;

export function stripIds(data: AppData): Record<TableName, Record<string, unknown>[]> {
  return {
    concursos: data.concursos.map((c) => ({ ...c })),
    disciplinas: data.disciplinas.map((d) => ({ ...d, concurso_id: d.concurso_id ?? null })),
    topicos: data.topicos.map((t) => ({ ...t })),
    sessoes: data.sessoes.map((s) => ({
      ...s, disciplina_id: s.disciplina_id ?? null, topico_id: s.topico_id ?? null, modo: s.modo,
    })),
    blocos: data.blocos.map((b) => ({ ...b })),
    baterias: data.baterias.map((b) => ({ ...b, topico_id: b.topico_id ?? null })),
    simulados: data.simulados.map((s) => ({
      ...s,
      concurso_id: s.concurso_id ?? null,
      disciplina_id: s.disciplina_id ?? null,
      topico_id: s.topico_id ?? null,
    })),
    revisoes: data.revisoes.map((r) => ({
      ...r, disciplina_id: r.disciplina_id ?? null, topico_id: r.topico_id ?? null,
      concluida_em: r.concluida_em ?? null,
    })),
    erros: data.erros.map((e) => ({
      ...e, disciplina_id: e.disciplina_id ?? null, topico_id: e.topico_id ?? null,
    })),
  };
}

export async function fetchAll(): Promise<AppData | null> {
  const { supabase } = await import('./supabase');
  if (!supabase) return null;
  try {
    const keys = Object.keys(TABLES) as TableName[];
    const results = await Promise.all(
      keys.map(async (k) => {
        const { data, error } = await supabase.from(TABLES[k]).select('*');
        if (error) throw error;
        return [k as DataKey, (data ?? [])] as const;
      }),
    );
    const out = { ...EMPTY_DATA };
    for (const [k, rows] of results) {
      (out[k] as unknown[]) = rows;
    }
    out.topicos = out.topicos.map((t) => ({ ...t, anotacoes: t.anotacoes ?? '' }));
    return out;
  } catch (e) {
    console.error('Supabase fetch failed, using local storage:', e);
    return null;
  }
}

export async function saveAll(data: AppData): Promise<boolean> {
  const { supabase } = await import('./supabase');
  if (!supabase) return false;
  try {
    const payload = stripIds(data);
    const keys = Object.keys(TABLES) as TableName[];
    // Upsert first (a partial failure never wipes remote rows), then remove deleted ids.
    for (const k of keys) {
      const rows = payload[k];
      if (rows.length > 0) {
        const { error } = await supabase.from(TABLES[k]).upsert(rows, { onConflict: 'id' });
        if (error) throw error;
      }
      const keep = new Set(rows.map((r) => String(r.id)));
      const { data: existing, error: selectError } = await supabase.from(TABLES[k]).select('id');
      if (selectError) throw selectError;
      const toDelete = (existing ?? []).map((r) => String(r.id)).filter((id) => !keep.has(id));
      if (toDelete.length > 0) {
        const { error } = await supabase.from(TABLES[k]).delete().in('id', toDelete);
        if (error) throw error;
      }
    }
    return true;
  } catch (e) {
    console.error('Supabase save failed:', e);
    return false;
  }
}

export async function clearRemote(): Promise<boolean> {
  const { supabase } = await import('./supabase');
  if (!supabase) return false;
  try {
    for (const k of Object.keys(TABLES) as TableName[]) {
      const { error } = await supabase.from(TABLES[k]).delete().neq('id', '00000000-0000-0000-0000-000000000000');
      if (error) throw error;
    }
    return true;
  } catch (e) {
    console.error('Supabase clear failed:', e);
    return false;
  }
}

function seededTopic(disciplinaId: string, nome: string, flags: Partial<Topico> = {}): Topico {
  return {
    id: uid(),
    disciplina_id: disciplinaId,
    nome,
    teoria_lida: false,
    resumo_feito: false,
    revisao1_feita: false,
    revisao2_feita: false,
    revisao3_feita: false,
    anotacoes: '',
    ...flags,
  };
}

export function buildSampleData(): AppData {
  const data: AppData = { ...EMPTY_DATA, concursos: [], disciplinas: [], topicos: [] };

  data.concursos.push({
    id: uid(),
    nome: 'Concurso Analista de TI',
    orgao: 'Tribunal de Justiça',
    data_prova: addDaysISO(75),
  });

  const ids = { port: uid(), const: uid(), rlm: uid(), info: uid(), adm: uid() };
  const disc: [string, string, string, number, number][] = [
    [ids.port, 'Português', '#6366f1', 2, 0],
    [ids.const, 'Direito Constitucional', '#0ea5e9', 2, 1],
    [ids.rlm, 'Raciocínio Lógico', '#10b981', 1, 2],
    [ids.info, 'Informática / TI', '#f59e0b', 2, 3],
    [ids.adm, 'Conhecimentos Específicos', '#ec4899', 3, 4],
  ];
  for (const [id, nome, cor, peso, ordem] of disc) {
    data.disciplinas.push({ id, concurso_id: data.concursos[0].id, nome, cor, peso_horas: peso, ordem });
  }

  const top = {
    port: [
      seededTopic(ids.port, 'Interpretação de Texto', { teoria_lida: true, resumo_feito: true, revisao1_feita: true }),
      seededTopic(ids.port, 'Crase', { teoria_lida: true, resumo_feito: true }),
      seededTopic(ids.port, 'Concordância Verbal', { teoria_lida: true, resumo_feito: true, revisao1_feita: true, revisao2_feita: true }),
      seededTopic(ids.port, 'Pontuação', {}),
    ],
    const: [
      seededTopic(ids.const, 'Princípios Fundamentais (art. 1º ao 4º)', { teoria_lida: true, resumo_feito: true, revisao1_feita: true }),
      seededTopic(ids.const, 'Direitos e Garantias Fundamentais', { teoria_lida: true, resumo_feito: true }),
      seededTopic(ids.const, 'Organização do Estado', {}),
    ],
    rlm: [
      seededTopic(ids.rlm, 'Proposições Lógicas', { teoria_lida: true, resumo_feito: true, revisao1_feita: true }),
      seededTopic(ids.rlm, 'Análise Combinatória', { teoria_lida: true }),
      seededTopic(ids.rlm, 'Probabilidade', {}),
    ],
    info: [
      seededTopic(ids.info, 'Redes e Internet', { teoria_lida: true, resumo_feito: true, revisao1_feita: true }),
      seededTopic(ids.info, 'Segurança da Informação', { teoria_lida: true, resumo_feito: true }),
      seededTopic(ids.info, 'Banco de Dados', {}),
    ],
    adm: [
      seededTopic(ids.adm, 'Planejamento Estratégico', { teoria_lida: true, resumo_feito: true }),
      seededTopic(ids.adm, 'Gestão de Processos', { teoria_lida: true, resumo_feito: true, revisao1_feita: true }),
      seededTopic(ids.adm, 'Governança de TI e COBIT', {}),
    ],
  };
  for (const list of Object.values(top)) data.topicos.push(...list);

  // 30 days of realistic sessions
  const sessoes: SessaoEstudo[] = [];
  const pattern: [string, number][] = [
    [ids.port, 5400], [ids.const, 7200], [ids.rlm, 3600],
    [ids.info, 5400], [ids.adm, 9000], [ids.port, 4500],
    [ids.const, 5400], [ids.info, 7200], [ids.adm, 7200],
  ];
  for (let d = 29; d >= 0; d--) {
    if (d % 7 === 5) continue; // rest days
    const [discId, baseDur] = pattern[d % pattern.length];
    sessoes.push({
      id: uid(),
      disciplina_id: discId,
      topico_id: null,
      duracao_seg: baseDur + Math.floor(Math.random() * 1800),
      modo: d % 2 === 0 ? 'pomodoro' : 'livre',
      data: addDaysISO(-d),
    });
    if (d % 4 === 0) {
      const [discId2, baseDur2] = pattern[(d + 3) % pattern.length];
      sessoes.push({
        id: uid(),
        disciplina_id: discId2,
        topico_id: null,
        duracao_seg: baseDur2 + Math.floor(Math.random() * 1200),
        modo: 'livre',
        data: addDaysISO(-d),
      });
    }
  }
  data.sessoes = sessoes;

  // Study cycle
  const ciclo: [string, number, number][] = [
    [ids.adm, 3, 0], [ids.port, 2, 1], [ids.const, 2, 2],
    [ids.info, 2, 3], [ids.rlm, 1, 4], [ids.port, 1.5, 5],
  ];
  data.blocos = ciclo.map(([discId, horas, ordem]) => ({
    id: uid(), disciplina_id: discId, horas, ordem,
  }));

  // Question batteries across last 20 days
  const baterias: BateriaQuestoes[] = [];
  const bancaFor = (i: number) => ['Cebraspe', 'FGV', 'FCC', 'Vunesp'][i % 4];
  const totals = [20, 15, 25, 10, 30, 20, 15, 25, 20, 10, 30, 15];
  const rates = [0.85, 0.72, 0.9, 0.55, 0.78, 0.62, 0.4, 0.83, 0.7, 0.58, 0.88, 0.45];
  const discKeys: (keyof typeof ids)[] = ['port', 'const', 'rlm', 'info', 'adm'];
  for (let i = 0; i < 12; i++) {
    const total = totals[i];
    const acertos = Math.round(total * rates[i]);
    baterias.push({
      id: uid(),
      disciplina_id: ids[discKeys[i % discKeys.length]],
      topico_id: null,
      banca: bancaFor(i),
      total,
      acertos,
      data: addDaysISO(-Math.floor(i * 1.7)),
    });
  }
  data.baterias = baterias;

  // Mock exams
  data.simulados = [
    { id: uid(), concurso_id: data.concursos[0].id, disciplina_id: ids.port, topico_id: top.port[0].id, nome: 'Simulado 1 — Português', total_questoes: 60, acertos: 36, tempo_min: 240, data: addDaysISO(-40) },
    { id: uid(), concurso_id: data.concursos[0].id, disciplina_id: ids.const, topico_id: top.const[0].id, nome: 'Simulado 2 — Constitucional', total_questoes: 60, acertos: 42, tempo_min: 225, data: addDaysISO(-20) },
    { id: uid(), concurso_id: data.concursos[0].id, disciplina_id: ids.info, topico_id: top.info[0].id, nome: 'Simulado 3 — Informática', total_questoes: 80, acertos: 58, tempo_min: 290, data: addDaysISO(-5) },
  ];

  // Reviews: overdue, today, upcoming
  const r = (discId: string, topicoId: string | null, descricao: string, tipo: string, offset: number, concluida = false): Revisao => ({
    id: uid(), disciplina_id: discId, topico_id: topicoId, descricao, tipo,
    data_programada: addDaysISO(offset), concluida, concluida_em: concluida ? addDaysISO(0) : null,
  });
  data.revisoes = [
    r(ids.port, top.port[0].id, 'Revisão 25d: Interpretação de Texto', '25d', -2),
    r(ids.const, top.const[0].id, 'Revisão 25d: Princípios Fundamentais', '25d', -1),
    r(ids.info, top.info[1].id, 'Revisão 25d: Segurança da Informação', '25d', 0),
    r(ids.port, top.port[2].id, 'Revisão 25d: Concordância Verbal', '25d', 0),
    r(ids.adm, top.adm[1].id, 'Revisão 50d: Gestão de Processos', '50d', 1),
    r(ids.rlm, top.rlm[0].id, 'Revisão 25d: Proposições Lógicas', '25d', 2),
    r(ids.const, top.const[1].id, 'Revisão 50d: Direitos e Garantias', '50d', 4),
    r(ids.port, top.port[1].id, 'Revisão 25d: Crase', '25d', 0, true),
    r(ids.rlm, top.rlm[1].id, 'Revisão 25d: Análise Combinatória', '25d', -3, true),
  ];

  // Mistake notebook
  const e = (discId: string, enunciado: string, motivo: string, pulo: string, tags: string, dias: number): Erro => ({
    id: uid(), disciplina_id: discId, topico_id: null,
    enunciado, motivo, pulo_gato: pulo, tags, data: addDaysISO(-dias),
  });
  data.erros = [
    e(ids.port, 'Crase antes de palavras masculinas — "à vontade" vs "a vontade"', 'Confundi expressão adjetiva com adverbial', 'Se der para trocar por "literalmente", é "à vontade" (adverbial).', 'crase, portugues', 3),
    e(ids.const, 'Questão sobre remuneração x subsistência de servidores', 'Troquei os conceitos de remuneração e subsistência', 'Remuneração = preço do serviço; Subsistência = indenização por despesa.', 'constitucional, servidores', 5),
    e(ids.info, 'Criptografia simétrica x assimétrica — velocidade e chaves', 'Inverti a relação entre número de chaves e performance', 'Simétrica = 1 chave, rápida. Assimétrica = 2 chaves, lenta, ideal p/ troca inicial.', 'seguranca, criptografia', 2),
    e(ids.rlm, 'Negação de "Todo A é B"', 'Esqueci o inverso lógico da quantificador universal', 'Negação de "Todo A é B" = "Existe A que não é B".', 'logica, negacao', 1),
  ];

  return data;
}

export function exportJSON(data: AppData): string {
  return JSON.stringify({ version: 1, exported_at: new Date().toISOString(), data }, null, 2);
}

export function parseImportJSON(text: string): AppData {
  const parsed = JSON.parse(text);
  const data = (parsed?.data ?? parsed) as Partial<AppData>;
  const result: AppData = { ...EMPTY_DATA };
  for (const key of Object.keys(EMPTY_DATA) as DataKey[]) {
    if (Array.isArray(data[key])) {
      (result[key] as unknown[]) = data[key] as unknown[];
    }
  }
  result.topicos = result.topicos.map((t) => ({ ...t, anotacoes: t.anotacoes ?? '' }));
  return result;
}
