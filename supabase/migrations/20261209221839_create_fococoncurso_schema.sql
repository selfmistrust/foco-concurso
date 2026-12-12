/*
# FocoConcurso schema (single-tenant, no auth)

1. New Tables
- `concursos` — public exams/edits the user is studying for (nome, orgao, data_prova)
- `disciplinas` — subjects inside an edital (nome, cor, peso_horas, ordem)
- `topicos` — edital topics per subject with progress flags (teoria_lida, resumo_feito, revisao1/2/3)
- `sessoes_estudo` — study sessions saved by the timer (duracao_seg, modo)
- `blocos_ciclo` — study cycle blocks (disciplina + horas + ordem)
- `baterias_questoes` — question battery records (banca, total, acertos)
- `simulados` — full mock exam records (nota, tempo)
- `revisoes` — spaced review schedule (tipo, data_programada, concluida)
- `erros` — mistake notebook entries (enunciado, motivo, pulo_gato, tags)

2. Security
- This is a single-user personal dashboard with NO sign-in screen. The frontend always
  talks to the Data API with the anon key. RLS is enabled on every table and all
  policies are intentionally `TO anon, authenticated USING (true)` because the data
  is a personal single-tenant dataset and there is no auth model.
- CRUD grants are given to `anon` + `authenticated` for each table.
*/

CREATE TABLE IF NOT EXISTS concursos (
  id uuid PRIMARY KEY,
  nome text NOT NULL,
  orgao text DEFAULT '',
  data_prova date,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS disciplinas (
  id uuid PRIMARY KEY,
  concurso_id uuid REFERENCES concursos(id) ON DELETE CASCADE,
  nome text NOT NULL,
  cor text NOT NULL DEFAULT '#6366f1',
  peso_horas numeric NOT NULL DEFAULT 1,
  ordem int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS topicos (
  id uuid PRIMARY KEY,
  disciplina_id uuid NOT NULL REFERENCES disciplinas(id) ON DELETE CASCADE,
  nome text NOT NULL,
  teoria_lida boolean NOT NULL DEFAULT false,
  resumo_feito boolean NOT NULL DEFAULT false,
  revisao1_feita boolean NOT NULL DEFAULT false,
  revisao2_feita boolean NOT NULL DEFAULT false,
  revisao3_feita boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessoes_estudo (
  id uuid PRIMARY KEY,
  disciplina_id uuid REFERENCES disciplinas(id) ON DELETE CASCADE,
  topico_id uuid REFERENCES topicos(id) ON DELETE SET NULL,
  duracao_seg int NOT NULL,
  modo text NOT NULL DEFAULT 'livre',
  data date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS blocos_ciclo (
  id uuid PRIMARY KEY,
  disciplina_id uuid NOT NULL REFERENCES disciplinas(id) ON DELETE CASCADE,
  horas numeric NOT NULL DEFAULT 1,
  ordem int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS baterias_questoes (
  id uuid PRIMARY KEY,
  disciplina_id uuid NOT NULL REFERENCES disciplinas(id) ON DELETE CASCADE,
  topico_id uuid REFERENCES topicos(id) ON DELETE SET NULL,
  banca text NOT NULL DEFAULT '',
  total int NOT NULL,
  acertos int NOT NULL,
  data date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS simulados (
  id uuid PRIMARY KEY,
  concurso_id uuid REFERENCES concursos(id) ON DELETE SET NULL,
  nome text NOT NULL,
  total_questoes int NOT NULL,
  acertos int NOT NULL,
  tempo_min int NOT NULL DEFAULT 0,
  data date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS revisoes (
  id uuid PRIMARY KEY,
  disciplina_id uuid REFERENCES disciplinas(id) ON DELETE CASCADE,
  topico_id uuid REFERENCES topicos(id) ON DELETE SET NULL,
  descricao text NOT NULL,
  tipo text NOT NULL DEFAULT 'manual',
  data_programada date NOT NULL,
  concluida boolean NOT NULL DEFAULT false,
  concluida_em date,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS erros (
  id uuid PRIMARY KEY,
  disciplina_id uuid REFERENCES disciplinas(id) ON DELETE CASCADE,
  topico_id uuid REFERENCES topicos(id) ON DELETE SET NULL,
  enunciado text NOT NULL,
  motivo text NOT NULL DEFAULT '',
  pulo_gato text NOT NULL DEFAULT '',
  tags text NOT NULL DEFAULT '',
  data date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE concursos ENABLE ROW LEVEL SECURITY;
ALTER TABLE disciplinas ENABLE ROW LEVEL SECURITY;
ALTER TABLE topicos ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessoes_estudo ENABLE ROW LEVEL SECURITY;
ALTER TABLE blocos_ciclo ENABLE ROW LEVEL SECURITY;
ALTER TABLE baterias_questoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE simulados ENABLE ROW LEVEL SECURITY;
ALTER TABLE revisoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE erros ENABLE ROW LEVEL SECURITY;

-- Single-tenant personal data, no auth model: full anon+authenticated access is intentional.
DROP POLICY IF EXISTS "public_read_concursos" ON concursos;
CREATE POLICY "public_read_concursos" ON concursos FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public_insert_concursos" ON concursos;
CREATE POLICY "public_insert_concursos" ON concursos FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public_update_concursos" ON concursos;
CREATE POLICY "public_update_concursos" ON concursos FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "public_delete_concursos" ON concursos;
CREATE POLICY "public_delete_concursos" ON concursos FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read_disciplinas" ON disciplinas;
CREATE POLICY "public_read_disciplinas" ON disciplinas FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public_insert_disciplinas" ON disciplinas;
CREATE POLICY "public_insert_disciplinas" ON disciplinas FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public_update_disciplinas" ON disciplinas;
CREATE POLICY "public_update_disciplinas" ON disciplinas FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "public_delete_disciplinas" ON disciplinas;
CREATE POLICY "public_delete_disciplinas" ON disciplinas FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read_topicos" ON topicos;
CREATE POLICY "public_read_topicos" ON topicos FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public_insert_topicos" ON topicos;
CREATE POLICY "public_insert_topicos" ON topicos FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public_update_topicos" ON topicos;
CREATE POLICY "public_update_topicos" ON topicos FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "public_delete_topicos" ON topicos;
CREATE POLICY "public_delete_topicos" ON topicos FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read_sessoes" ON sessoes_estudo;
CREATE POLICY "public_read_sessoes" ON sessoes_estudo FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public_insert_sessoes" ON sessoes_estudo;
CREATE POLICY "public_insert_sessoes" ON sessoes_estudo FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public_update_sessoes" ON sessoes_estudo;
CREATE POLICY "public_update_sessoes" ON sessoes_estudo FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "public_delete_sessoes" ON sessoes_estudo;
CREATE POLICY "public_delete_sessoes" ON sessoes_estudo FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read_blocos" ON blocos_ciclo;
CREATE POLICY "public_read_blocos" ON blocos_ciclo FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public_insert_blocos" ON blocos_ciclo;
CREATE POLICY "public_insert_blocos" ON blocos_ciclo FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public_update_blocos" ON blocos_ciclo;
CREATE POLICY "public_update_blocos" ON blocos_ciclo FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "public_delete_blocos" ON blocos_ciclo;
CREATE POLICY "public_delete_blocos" ON blocos_ciclo FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read_baterias" ON baterias_questoes;
CREATE POLICY "public_read_baterias" ON baterias_questoes FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public_insert_baterias" ON baterias_questoes;
CREATE POLICY "public_insert_baterias" ON baterias_questoes FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public_update_baterias" ON baterias_questoes;
CREATE POLICY "public_update_baterias" ON baterias_questoes FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "public_delete_baterias" ON baterias_questoes;
CREATE POLICY "public_delete_baterias" ON baterias_questoes FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read_simulados" ON simulados;
CREATE POLICY "public_read_simulados" ON simulados FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public_insert_simulados" ON simulados;
CREATE POLICY "public_insert_simulados" ON simulados FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public_update_simulados" ON simulados;
CREATE POLICY "public_update_simulados" ON simulados FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "public_delete_simulados" ON simulados;
CREATE POLICY "public_delete_simulados" ON simulados FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read_revisoes" ON revisoes;
CREATE POLICY "public_read_revisoes" ON revisoes FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public_insert_revisoes" ON revisoes;
CREATE POLICY "public_insert_revisoes" ON revisoes FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public_update_revisoes" ON revisoes;
CREATE POLICY "public_update_revisoes" ON revisoes FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "public_delete_revisoes" ON revisoes;
CREATE POLICY "public_delete_revisoes" ON revisoes FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read_erros" ON erros;
CREATE POLICY "public_read_erros" ON erros FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public_insert_erros" ON erros;
CREATE POLICY "public_insert_erros" ON erros FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public_update_erros" ON erros;
CREATE POLICY "public_update_erros" ON erros FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "public_delete_erros" ON erros;
CREATE POLICY "public_delete_erros" ON erros FOR DELETE TO anon, authenticated USING (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON concursos TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON disciplinas TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON topicos TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON sessoes_estudo TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON blocos_ciclo TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON baterias_questoes TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON simulados TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON revisoes TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON erros TO anon, authenticated;