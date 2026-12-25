import { AppData, DISCIPLINA_COLORS, uid } from './types';

function csvField(value: string): string {
  return /[";\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

const yesNo = (value: boolean) => (value ? 'Sim' : 'Não');

/**
 * One row per topic (plus a row for disciplines without topics), ready for
 * Excel/Sheets in pt-BR: semicolon separator, UTF-8 BOM and CRLF line endings.
 */
export function editalToCSV(data: AppData): string {
  const header = ['Disciplina', 'Tópico', 'Teoria', 'Resumo', 'R1', 'R2', 'R3'];
  const rows: string[][] = [];
  const disciplinas = data.disciplinas.slice().sort((a, b) => a.ordem - b.ordem);
  for (const d of disciplinas) {
    const topicos = data.topicos.filter((t) => t.disciplina_id === d.id);
    if (topicos.length === 0) {
      rows.push([d.nome, '', '', '', '', '', '']);
    }
    for (const t of topicos) {
      rows.push([
        d.nome,
        t.nome,
        yesNo(t.teoria_lida),
        yesNo(t.resumo_feito),
        yesNo(t.revisao1_feita),
        yesNo(t.revisao2_feita),
        yesNo(t.revisao3_feita),
      ]);
    }
  }
  return `\uFEFF${[header, ...rows].map((r) => r.map(csvField).join(';')).join('\r\n')}`;
}

export function downloadText(filename: string, content: string, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Parses CSV text into rows, handling quotes, BOM and ; or , separators. */
export function parseCSV(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const head = clean.split(/\r?\n/).slice(0, 3).join('\n');
  const semicolons = (head.match(/;/g) ?? []).length;
  const commas = (head.match(/,/g) ?? []).length;
  const delimiter = semicolons >= commas ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (quoted) {
      if (c === '"') {
        if (clean[i + 1] === '"') { field += '"'; i++; }
        else quoted = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === delimiter) {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && clean[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      if (row.some((v) => v.trim() !== '')) rows.push(row);
      row = [];
    } else {
      field += c;
    }
  }
  row.push(field);
  if (row.some((v) => v.trim() !== '')) rows.push(row);
  return rows;
}

function parseFlag(value: string | undefined): boolean | undefined {
  if (value === undefined) return undefined;
  const v = value.trim().toLowerCase();
  if (!v) return undefined;
  if (['sim', 's', '1', 'true', 'x', '✓', 'v', 'yes'].includes(v)) return true;
  if (['não', 'nao', 'n', '0', 'false', '-', 'no'].includes(v)) return false;
  return undefined;
}

export interface EditalImportResult {
  data: AppData;
  novasDisciplinas: number;
  novosTopicos: number;
  topicosAtualizados: number;
}

/** Merges a CSV (Disciplina;Tópico;Teoria;Resumo;R1;R2;R3) into the current edital. */
export function importEditalCSV(data: AppData, text: string): EditalImportResult {
  const rows = parseCSV(text);
  const disciplinas = [...data.disciplinas];
  const topicos = [...data.topicos];
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const keys = ['teoria_lida', 'resumo_feito', 'revisao1_feita', 'revisao2_feita', 'revisao3_feita'] as const;
  let novasDisciplinas = 0;
  let novosTopicos = 0;
  let topicosAtualizados = 0;

  const start = rows[0] && same(rows[0][0] ?? '', 'Disciplina') ? 1 : 0;
  for (const row of rows.slice(start)) {
    const discName = (row[0] ?? '').trim();
    if (!discName) continue;
    let disc = disciplinas.find((d) => same(d.nome, discName));
    if (!disc) {
      disc = {
        id: uid(),
        concurso_id: data.concursos[0]?.id ?? null,
        nome: discName,
        cor: DISCIPLINA_COLORS[disciplinas.length % DISCIPLINA_COLORS.length],
        peso_horas: 1,
        ordem: disciplinas.length,
      };
      disciplinas.push(disc);
      novasDisciplinas++;
    }
    const discId = disc.id;

    const topName = (row[1] ?? '').trim();
    if (!topName) continue;
    const flags = [2, 3, 4, 5, 6].map((i) => parseFlag(row[i]));
    const existing = topicos.find((t) => t.disciplina_id === discId && same(t.nome, topName));
    if (existing) {
      const next = { ...existing };
      let changed = false;
      keys.forEach((k, i) => {
        const flag = flags[i];
        if (flag !== undefined && next[k] !== flag) {
          next[k] = flag;
          changed = true;
        }
      });
      if (changed) {
        topicos[topicos.findIndex((t) => t.id === existing.id)] = next;
        topicosAtualizados++;
      }
    } else {
      topicos.push({
        id: uid(),
        disciplina_id: discId,
        nome: topName,
        teoria_lida: flags[0] ?? false,
        resumo_feito: flags[1] ?? false,
        revisao1_feita: flags[2] ?? false,
        revisao2_feita: flags[3] ?? false,
        revisao3_feita: flags[4] ?? false,
        anotacoes: '',
      });
      novosTopicos++;
    }
  }
  return { data: { ...data, disciplinas, topicos }, novasDisciplinas, novosTopicos, topicosAtualizados };
}
