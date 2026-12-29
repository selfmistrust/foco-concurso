import { useState } from 'react';
import { Brain, Check, Eye, RotateCcw, Shuffle, X } from 'lucide-react';
import { AppData, Topico, addDaysISO, uid } from '@/lib/types';
import { EmptyState } from '@/components/ui';
import { RichText } from '@/components/RichText';

const ROUND_SIZE = 8;

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

interface Props {
  data: AppData;
  update: (fn: (prev: AppData) => AppData) => void;
}

export function EvocationTrainer({ data, update }: Props) {
  const [round, setRound] = useState<Topico[] | null>(null);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState({ lembrei: 0, naoLembrei: 0 });

  const current = round ? round[index] ?? null : null;
  const finished = round !== null && index >= round.length;
  const disc = current ? data.disciplinas.find((d) => d.id === current.disciplina_id) : null;
  const relatedErrors = current
    ? data.erros.filter(
        (e) => e.topico_id === current.id || (!e.topico_id && e.disciplina_id === current.disciplina_id),
      )
    : [];

  function start() {
    setRound(shuffle(data.topicos).slice(0, ROUND_SIZE));
    setIndex(0);
    setRevealed(false);
    setScore({ lembrei: 0, naoLembrei: 0 });
  }

  function stop() {
    setRound(null);
    setIndex(0);
    setRevealed(false);
  }

  function answer(lembrei: boolean) {
    if (!current) return;
    if (!lembrei) {
      update((prev) => {
        const exists = prev.revisoes.some(
          (r) => !r.concluida && r.tipo === 'evocacao' && r.topico_id === current.id,
        );
        if (exists) return prev;
        return {
          ...prev,
          revisoes: [
            ...prev.revisoes,
            {
              id: uid(),
              disciplina_id: current.disciplina_id,
              topico_id: current.id,
              descricao: `Evocação: ${current.nome}`,
              tipo: 'evocacao',
              data_programada: addDaysISO(1),
              concluida: false,
              concluida_em: null,
            },
          ],
        };
      });
    }
    setScore((s) => ({
      lembrei: s.lembrei + (lembrei ? 1 : 0),
      naoLembrei: s.naoLembrei + (lembrei ? 0 : 1),
    }));
    setRevealed(false);
    setIndex((i) => i + 1);
  }

  const checks = current
    ? [
        { label: 'Teoria', done: current.teoria_lida },
        { label: 'Resumo', done: current.resumo_feito },
        { label: 'R1', done: current.revisao1_feita },
        { label: 'R2', done: current.revisao2_feita },
        { label: 'R3', done: current.revisao3_feita },
      ]
    : [];

  return (
    <div className="card p-5">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Brain className="w-4 h-4 text-violet-500" /> Treino de evocação
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Sorteio aleatório de tópicos: tente explicar de memória antes de conferir.
          </p>
        </div>
        {round === null ? (
          <button onClick={start} disabled={data.topicos.length === 0} className="btn-primary shrink-0">
            <Shuffle className="w-4 h-4" /> Iniciar sorteio
          </button>
        ) : (
          <button onClick={stop} className="btn-secondary shrink-0 text-xs">
            <X className="w-3.5 h-3.5" /> Encerrar
          </button>
        )}
      </div>

      {data.topicos.length === 0 ? (
        <EmptyState
          icon={<Brain className="w-6 h-6" />}
          title="Nenhum tópico para treinar"
          description="Cadastre tópicos no Edital Verticalizado para sortear flashcards."
        />
      ) : finished ? (
        <div className="mt-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-5 text-center">
          <p className="font-semibold text-slate-800 dark:text-slate-100">
            Fim do sorteio: {score.lembrei} de {round?.length ?? 0} lembrados
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {score.naoLembrei > 0
              ? 'Os tópicos não lembrados entraram na fila de revisão para amanhã.'
              : 'Mandou bem! Todos lembrados.'}
          </p>
          <button onClick={start} className="btn-primary mt-4">
            <Shuffle className="w-4 h-4" /> Novo sorteio
          </button>
        </div>
      ) : current ? (
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs text-slate-400 dark:text-slate-500">
            <span>Tópico {index + 1} de {round?.length ?? 0}</span>
            <span>{score.lembrei} lembrados · {score.naoLembrei} para revisar</span>
          </div>
          <div className="mt-2 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 text-center">
            <span
              className="badge"
              style={{
                backgroundColor: `${disc?.cor ?? '#64748b'}20`,
                color: disc?.cor ?? '#64748b',
              }}
            >
              {disc?.nome ?? 'Geral'}
            </span>
            <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 dark:text-slate-500 mt-4">
              Explique de memória
            </p>
            <p className="text-xl font-bold text-slate-800 dark:text-slate-100 mt-1">{current.nome}</p>

            {!revealed ? (
              <button onClick={() => setRevealed(true)} className="btn-secondary mt-5 mx-auto">
                <Eye className="w-4 h-4" /> Mostrar resposta
              </button>
            ) : (
              <div className="mt-5 text-left">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-2">
                  Seu progresso neste tópico
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {checks.map((c) => (
                    <span
                      key={c.label}
                      className={`badge ${
                        c.done
                          ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {c.label}
                    </span>
                  ))}
                </div>

                {relatedErrors.length > 0 && (
                  <div className="mt-4 space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                      Anotações do caderno de erros
                    </p>
                    {relatedErrors.slice(0, 3).map((e) => (
                      <div key={e.id} className="rounded-xl bg-amber-50 dark:bg-amber-950/30 p-3">
                        <p className="text-sm text-slate-700 dark:text-slate-200">{e.enunciado}</p>
                        {e.pulo_gato && (
                          <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-1">
                            Pulo do gato: {e.pulo_gato}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {current.anotacoes?.trim() && (
                  <div className="mt-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-3 text-left">
                    <p className="text-xs font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400 mb-1">Suas anotações</p>
                    <RichText text={current.anotacoes} className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed" />
                  </div>
                )}

                <div className="flex flex-wrap justify-center gap-2 mt-5">
                  <button
                    onClick={() => answer(true)}
                    className="btn bg-emerald-600 text-white hover:bg-emerald-700 focus:ring-emerald-500"
                  >
                    <Check className="w-4 h-4" /> Lembrei
                  </button>
                  <button
                    onClick={() => answer(false)}
                    className="btn border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <RotateCcw className="w-4 h-4" /> Não lembrei
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
