/*
# Associar simulados à disciplina e ao assunto

1. Alterações na tabela existente
- `simulados.disciplina_id` — disciplina do edital relacionada ao simulado; pode ficar vazio para simulados gerais.
- `simulados.topico_id` — assunto/tópico principal relacionado ao simulado; pode ficar vazio para simulados gerais.

2. Integridade
- `disciplina_id` referencia `disciplinas(id)` e fica nulo quando a disciplina relacionada for removida.
- `topico_id` referencia `topicos(id)` e fica nulo quando o tópico relacionado for removido.
- Registros antigos permanecem válidos e continuam representando simulados gerais até serem classificados.

3. Performance
- Índices são criados para acelerar filtros por disciplina e assunto.

4. Segurança
- A tabela `simulados` já possui RLS e políticas CRUD para `anon, authenticated` no modelo single-tenant do aplicativo.
- Os privilégios existentes continuam cobrindo leitura e escrita desses novos campos.
*/

ALTER TABLE simulados
  ADD COLUMN IF NOT EXISTS disciplina_id uuid REFERENCES disciplinas(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS topico_id uuid REFERENCES topicos(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_simulados_disciplina_id ON simulados(disciplina_id);
CREATE INDEX IF NOT EXISTS idx_simulados_topico_id ON simulados(topico_id);