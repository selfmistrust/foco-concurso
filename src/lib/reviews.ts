import { AppData, Concurso, Revisao, addDaysISO, todayISO, uid } from './types';

/**
 * Long-term spaced repetition cycles (in days).
 * Reviews are anchored at the end of a study block, not at the moment a
 * record is created, and the cycle is compressed when the exam is near.
 */
export const BASE_REVIEW_INTERVALS = [25, 50];

/** The nearest upcoming exam, with the days remaining until it. */
export function nextExam(data: AppData, from = todayISO()): { concurso: Concurso; dias: number } | null {
  const upcoming = data.concursos
    .filter((c): c is Concurso & { data_prova: string } => typeof c.data_prova === 'string' && c.data_prova >= from)
    .sort((a, b) => a.data_prova.localeCompare(b.data_prova));
  if (upcoming.length === 0) return null;
  const concurso = upcoming[0];
  const exam = new Date(`${concurso.data_prova}T12:00:00`);
  const now = new Date(`${from}T12:00:00`);
  return { concurso, dias: Math.max(0, Math.round((exam.getTime() - now.getTime()) / 86_400_000)) };
}

/** Days until the nearest upcoming exam, or null when no exam date is set. */
export function daysUntilExam(data: AppData, from = todayISO()): number | null {
  return nextExam(data, from)?.dias ?? null;
}

/**
 * The two review offsets used for the next block. With a distant (or unknown)
 * exam we keep 25/50 days. As the exam approaches, both intervals shrink
 * proportionally so the last review still happens a few days before the test.
 */
export function reviewIntervals(data: AppData): number[] {
  const days = daysUntilExam(data);
  const max = BASE_REVIEW_INTERVALS[BASE_REVIEW_INTERVALS.length - 1];
  if (days === null || days >= max) return [...BASE_REVIEW_INTERVALS];
  const usable = Math.max(1, days - 3); // keep a small margin before the exam
  const factor = usable / max;
  const scaled = BASE_REVIEW_INTERVALS.map((d) => Math.max(1, Math.round(d * factor)));
  return Array.from(new Set(scaled));
}

/**
 * Builds the spaced reviews for a finished block (study session or question
 * battery). At most two pending reviews per discipline/topic pair are kept,
 * so repeated sessions do not flood the schedule.
 */
export function planSpacedReviews(
  data: AppData,
  disciplinaId: string | null,
  topicoId: string | null,
  origem: 'bloco' | 'questoes' = 'bloco',
): Revisao[] {
  const discId = disciplinaId ?? data.topicos.find((t) => t.id === topicoId)?.disciplina_id ?? null;
  if (!discId) return [];
  const topId = topicoId ?? null;

  const pending = data.revisoes.filter(
    (r) =>
      !r.concluida &&
      r.tipo !== 'manual' &&
      r.tipo !== 'evocacao' &&
      r.disciplina_id === discId &&
      (r.topico_id ?? null) === topId,
  );
  const slots = Math.max(0, BASE_REVIEW_INTERVALS.length - pending.length);
  if (slots === 0) return [];

  const discNome = data.disciplinas.find((d) => d.id === discId)?.nome ?? 'Matéria';
  const existingDates = new Set(pending.map((r) => r.data_programada));
  const out: Revisao[] = [];

  for (const dias of reviewIntervals(data)) {
    if (out.length >= slots) break;
    const dataProgramada = addDaysISO(dias);
    if (existingDates.has(dataProgramada)) continue;
    out.push({
      id: uid(),
      disciplina_id: discId,
      topico_id: topId,
      descricao: `${origem === 'questoes' ? 'Revisão de questões' : 'Revisão de bloco'}: ${discNome} (${dias}d)`,
      tipo: `${dias}d`,
      data_programada: dataProgramada,
      concluida: false,
      concluida_em: null,
    });
  }
  return out;
}
