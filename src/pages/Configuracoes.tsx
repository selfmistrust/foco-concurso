import { useRef, useState } from 'react';
import { Database, Download, Moon, Sun, Trash2, Upload, Wifi, WifiOff } from 'lucide-react';
import { AppData } from '@/lib/types';
import { exportJSON, parseImportJSON } from '@/lib/store';
import { isSupabaseEnabled } from '@/lib/supabase';

interface Props {
  data: AppData;
  replaceAll: (data: AppData) => void;
  resetAll: () => void;
  dark: boolean;
  toggleDark: () => void;
  backend: 'supabase' | 'local';
}

export function Configuracoes({ data, replaceAll, resetAll, dark, toggleDark, backend }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  function download() {
    const blob = new Blob([exportJSON(data)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fococoncurso-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMsg('Backup exportado com sucesso.');
  }

  function importFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseImportJSON(String(reader.result));
        replaceAll(parsed);
        setMsg('Backup importado com sucesso.');
      } catch {
        setMsg('Arquivo inválido. Verifique se é um backup do FocoConcurso.');
      }
    };
    reader.readAsText(file);
  }

  const totalRegistros =
    data.concursos.length + data.disciplinas.length + data.topicos.length + data.sessoes.length +
    data.blocos.length + data.baterias.length + data.simulados.length + data.revisoes.length + data.erros.length;

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Configurações</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Aparência, backup e dados do sistema.</p>
      </div>

      {/* Aparencia */}
      <div className="card p-5">
        <h3 className="font-semibold text-slate-800 dark:text-slate-100 mb-3">Aparência</h3>
        <button onClick={toggleDark} className="btn-secondary">
          {dark ? <><Sun className="w-4 h-4" /> Mudar para modo claro</> : <><Moon className="w-4 h-4" /> Mudar para modo escuro</>}
        </button>
      </div>

      {/* Backup */}
      <div className="card p-5">
        <h3 className="font-semibold text-slate-800 dark:text-slate-100 mb-1">Backup dos dados</h3>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
          Exporte todas as informações em JSON para não perder nada, e importe quando quiser restaurar.
        </p>
        <div className="flex flex-wrap gap-3">
          <button onClick={download} className="btn-primary"><Download className="w-4 h-4" /> Exportar backup</button>
          <button onClick={() => fileRef.current?.click()} className="btn-secondary"><Upload className="w-4 h-4" /> Importar backup</button>
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) importFile(f); e.target.value = ''; }} />
        </div>
        {msg && <p className="text-sm text-emerald-600 dark:text-emerald-400 mt-3">{msg}</p>}
      </div>

      {/* Armazenamento */}
      <div className="card p-5">
        <h3 className="font-semibold text-slate-800 dark:text-slate-100 mb-1">Armazenamento</h3>
        <div className="flex items-center gap-2 mt-2 text-sm">
          {backend === 'supabase'
            ? <><Wifi className="w-4 h-4 text-emerald-500" /> <span className="text-slate-600 dark:text-slate-300">Conectado ao Supabase — seus dados sincronizam na nuvem automaticamente.</span></>
            : <><WifiOff className="w-4 h-4 text-amber-500" /> <span className="text-slate-600 dark:text-slate-300">Modo local — os dados ficam salvos neste navegador.</span></>}
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 flex items-center gap-2">
          <Database className="w-4 h-4" /> {totalRegistros} registros no total.
        </p>
        {!isSupabaseEnabled && (
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">
            Dica: use a exportação JSON regularmente como segurança extra.
          </p>
        )}
      </div>

      {/* Reset */}
      <div className="card p-5 border-rose-200 dark:border-rose-900">
        <h3 className="font-semibold text-rose-600 dark:text-rose-400 mb-1 flex items-center gap-2">
          <Trash2 className="w-4 h-4" /> Zona de risco
        </h3>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
          Remove todos os dados de exemplo e registros, começando do zero.
        </p>
        {confirmReset ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-medium text-rose-600 dark:text-rose-400">Tem certeza? Esta ação não pode ser desfeita.</span>
            <button onClick={() => { resetAll(); setConfirmReset(false); setMsg('Dados limpos. Comece do zero cadastrando seu edital!'); }}
              className="btn-danger">Sim, apagar tudo</button>
            <button onClick={() => setConfirmReset(false)} className="btn-secondary">Cancelar</button>
          </div>
        ) : (
          <button onClick={() => setConfirmReset(true)} className="btn-danger">
            <Trash2 className="w-4 h-4" /> Limpar dados de exemplo e começar do zero
          </button>
        )}
      </div>
    </div>
  );
}
