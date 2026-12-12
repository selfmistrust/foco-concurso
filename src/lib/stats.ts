import { AppData, BateriaQuestoes, Disciplina, Revisao, addDaysISO, todayISO } from '@/lib/types';

export function sessionsSeconds(data: AppData, filter?: { from?: string; to?: string; disciplinaId?: string }): number {
  return data.sessoes
    .filter((s) => {
      if (filter?.from && s.data < filter.from) return false;
      if (filter?.to && s.data > filter.to) return false;
      if (filter?.disciplinaId && s.disciplina_id !== filter.disciplinaId) return false;
      return true;
    })
    .reduce((acc, s) => acc + s.duracao_seg, 0);
}

export function todaySeconds(data: AppData): number {
  const t = todayISO();
  return sessionsSeconds(data, { from: t, to: t });
}

export function weekSeconds(data: AppData): number {
  return sessionsSeconds(data, { from: addDaysISO(-6), to: todayISO() });
}

export function overallAccuracy(data: AppData): { pct: number; total: number; acertos: number } {
  const total = data.baterias.reduce((a, b) => a + b.total, 0);
  const acertos = data.baterias.reduce((a, b) => a + b.acertos, 0);
  return { pct: total > 0 ? Math.round((acertos / total) * 100) : 0, total, acertos };
}

export function streakDays(data: AppData): number {
  const dates = new Set(data.sessoes.map((s) => s.data));
  let streak = 0;
  let cursor = todayISO();
  // Allow today to be missing without breaking yesterday's streak
  if (!dates.has(cursor)) cursor = addDaysISO(-1);
  while (dates.has(cursor)) {
    streak++;
    cursor = addDaysISO(-streak);
  }
  return streak;
}

export function last7Days(data: AppData): { day: string; label: string; hours: number }[] {
  const out: { day: string; label: string; hours: number }[] = [];
  const names = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  for (let i = 6; i >= 0; i--) {
    const iso = addDaysISO(-i);
    const d = new Date(iso + 'T12:00:00');
    const secs = sessionsSeconds(data, { from: iso, to: iso });
    out.push({ day: iso, label: names[d.getDay()], hours: Math.round((secs / 3600) * 10) / 10 });
  }
  return out;
}

export function accuracyByDisciplina(data: AppData): { disciplina: Disciplina; total: number; acertos: number; pct: number }[] {
  return data.disciplinas
    .map((d) => {
      const bats = data.baterias.filter((b) => b.disciplina_id === d.id);
      const total = bats.reduce((a, b) => a + b.total, 0);
      const acertos = bats.reduce((a, b) => a + b.acertos, 0);
      return { disciplina: d, total, acertos, pct: total > 0 ? Math.round((acertos / total) * 100) : 0 };
    })
    .filter((r) => r.total > 0);
}

export function disciplinaProgress(data: AppData, disciplinaId: string): { done: number; total: number; pct: number } {
  const tops = data.topicos.filter((t) => t.disciplina_id === disciplinaId);
  if (tops.length === 0) return { done: 0, total: 0, pct: 0 };
  // A topic counts as done when theory has been read
  const done = tops.filter((t) => t.teoria_lida).length;
  return { done, total: tops.length, pct: Math.round((done / tops.length) * 100) };
}

export function overallEditalProgress(data: AppData): { done: number; total: number; pct: number } {
  const total = data.topicos.length;
  const done = data.topicos.filter((t) => t.teoria_lida).length;
  return { done, total, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
}

export function batteryStatus(pct: number): 'good' | 'warn' | 'bad' {
  if (pct >= 80) return 'good';
  if (pct >= 60) return 'warn';
  return 'bad';
}

export function reviewBuckets(data: AppData): { late: Revisao[]; today: Revisao[]; upcoming: Revisao[] } {
  const t = todayISO();
  const pending = data.revisoes.filter((r) => !r.concluida);
  return {
    late: pending.filter((r) => r.data_programada < t),
    today: pending.filter((r) => r.data_programada === t),
    upcoming: pending.filter((r) => r.data_programada > t).sort((a, b) => a.data_programada.localeCompare(b.data_programada)),
  };
}

export function sortBaterias(bats: BateriaQuestoes[]): BateriaQuestoes[] {
  return [...bats].sort((a, b) => b.data.localeCompare(a.data));
}
