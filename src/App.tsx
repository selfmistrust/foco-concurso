import { useEffect, useMemo, useRef, useState } from 'react';
import { SessaoEstudo } from '@/lib/types';
import {
  BookOpen, ChevronsLeft, CircleCheck, Flame, LayoutDashboard,
  Menu, Moon, NotebookPen, Repeat, Settings, Sun, Timer as TimerIcon, Wifi, WifiOff, X,
} from 'lucide-react';
import { useStore } from '@/hooks/useStore';
import { TimerProvider, useTimer } from '@/hooks/useTimer';
import { TimerWidget } from '@/components/TimerWidget';
import { MiniTimer } from '@/components/MiniTimer';
import { SessionHistory } from '@/components/SessionHistory';
import { Dashboard } from '@/pages/Dashboard';
import { Edital } from '@/pages/Edital';
import { Ciclo } from '@/pages/Ciclo';
import { Questoes } from '@/pages/Questoes';
import { Revisoes } from '@/pages/Revisoes';
import { CadernoErros } from '@/pages/CadernoErros';
import { Configuracoes } from '@/pages/Configuracoes';
import { reviewBuckets, streakDays } from '@/lib/stats';
import { planSpacedReviews } from '@/lib/reviews';

const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'foco', label: 'Cronômetro / Foco', icon: TimerIcon },
  { id: 'edital', label: 'Edital Verticalizado', icon: BookOpen },
  { id: 'ciclo', label: 'Ciclo de Estudos', icon: Repeat },
  { id: 'questoes', label: 'Questões & Simulados', icon: CircleCheck },
  { id: 'revisoes', label: 'Revisões', icon: Flame },
  { id: 'erros', label: 'Caderno de Erros', icon: NotebookPen },
] as const;

type PageId = (typeof NAV)[number]['id'] | 'config';

function HeaderTimerButton({ onOpen }: { onOpen: () => void }) {
  const t = useTimer();
  const active = t.running || t.elapsed > 0;
  return (
    <button
      onClick={() => { t.setMinimized(false); onOpen(); }}
      className="relative p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
      title="Modo Foco"
    >
      <TimerIcon className={`w-5 h-5 ${active ? 'text-indigo-500' : ''}`} />
      {active && <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />}
    </button>
  );
}

export default function App() {
  const { data, update } = useStore();
  const saveSession = (s: SessaoEstudo) => {
    update((prev) => ({
      ...prev,
      sessoes: [...prev.sessoes, s],
      revisoes: [...prev.revisoes, ...planSpacedReviews(prev, s.disciplina_id, s.topico_id)],
    }));
  };
  return (
    <TimerProvider data={data} onSave={saveSession}>
      <AppShell />
    </TimerProvider>
  );
}

function AppShell() {
  const { data, update, replaceAll, resetAll, loading, backend } = useStore();
  const [page, setPage] = useState<PageId>('dashboard');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(() => {
    try {
      const saved = localStorage.getItem('fococoncurso:dark');
      if (saved !== null) return saved === '1';
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try { localStorage.setItem('fococoncurso:dark', dark ? '1' : '0'); } catch { /* noop */ }
  }, [dark]);

  // Timer: collapse into the floating widget when leaving pages that show it.
  const timer = useTimer();
  const timerActiveRef = useRef(false);
  timerActiveRef.current = timer.running || timer.elapsed > 0;
  const setTimerMinimizedRef = useRef(timer.setMinimized);
  setTimerMinimizedRef.current = timer.setMinimized;
  useEffect(() => {
    const fullTimerVisible = page === 'foco' || page === 'dashboard';
    if (fullTimerVisible) setTimerMinimizedRef.current(false);
    else if (timerActiveRef.current) setTimerMinimizedRef.current(true);
  }, [page]);

  const pendingReviews = useMemo(() => {
    const b = reviewBuckets(data);
    return b.late.length + b.today.length;
  }, [data]);
  const streak = useMemo(() => streakDays(data), [data]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-4 border-indigo-500 border-t-transparent animate-spin" />
          <p className="text-sm text-slate-500 dark:text-slate-400">Carregando seus estudos...</p>
        </div>
      </div>
    );
  }

  const focusedSession = page === 'foco';

  return (
    <div className="min-h-screen flex bg-slate-100 dark:bg-slate-950">
      {/* Sidebar - desktop */}
      <aside className={`hidden md:flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-all duration-300 ${collapsed ? 'w-[72px]' : 'w-64'}`}>
        <Brand collapsed={collapsed} />
        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV.map((item) => (
            <NavButton key={item.id} item={item} active={page === item.id} collapsed={collapsed}
              onClick={() => setPage(item.id)} badge={item.id === 'revisoes' && pendingReviews > 0 ? pendingReviews : undefined} />
          ))}
        </nav>
        <div className="px-3 pb-4 space-y-1 border-t border-slate-200 dark:border-slate-800 pt-3">
          <button onClick={() => setPage('config')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
              page === 'config' ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}>
            <Settings className="w-5 h-5 shrink-0" /> {!collapsed && 'Configurações'}
          </button>
          <button onClick={() => setCollapsed(!collapsed)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
            {collapsed ? <ChevronsLeft className="w-5 h-5 rotate-180" /> : <ChevronsLeft className="w-5 h-5" />}
            {!collapsed && 'Recolher menu'}
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-72 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="flex items-center justify-between pr-3">
              <Brand collapsed={false} />
              <button onClick={() => setMobileOpen(false)} className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV.map((item) => (
                <NavButton key={item.id} item={item} active={page === item.id} collapsed={false}
                  onClick={() => { setPage(item.id); setMobileOpen(false); }}
                  badge={item.id === 'revisoes' && pendingReviews > 0 ? pendingReviews : undefined} />
              ))}
              <NavButton item={{ id: 'config', label: 'Configurações', icon: Settings }} active={page === 'config'} collapsed={false}
                onClick={() => { setPage('config'); setMobileOpen(false); }} />
            </nav>
          </aside>
        </div>
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/80 dark:bg-slate-900/80 backdrop-blur border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 px-4 md:px-6 h-16">
            <button onClick={() => setMobileOpen(true)} className="md:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
              <Menu className="w-5 h-5" />
            </button>
            <p className="font-semibold text-slate-700 dark:text-slate-200 truncate">
              {page === 'config' ? 'Configurações' : NAV.find((n) => n.id === page)?.label}
            </p>
            <div className="flex-1" />
            {streak > 0 && (
              <span className="badge bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300">
                <Flame className="w-3.5 h-3.5" /> {streak}d
              </span>
            )}
            {pendingReviews > 0 && (
              <span className="badge bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300">
                {pendingReviews} revisão{pendingReviews > 1 ? 'ões' : ''}
              </span>
            )}
            <span className="hidden sm:flex items-center gap-1.5 text-xs text-slate-400 dark:text-slate-500">
              {backend === 'supabase' ? <Wifi className="w-3.5 h-3.5 text-emerald-500" /> : <WifiOff className="w-3.5 h-3.5 text-amber-500" />}
              {backend === 'supabase' ? 'Nuvem' : 'Local'}
            </span>
            <HeaderTimerButton onOpen={() => setPage('foco')} />
            <button onClick={() => setDark(!dark)}
              className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
              {dark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
          </div>
        </header>

        <main className={`flex-1 overflow-y-auto ${focusedSession ? 'flex items-start justify-center' : ''}`}>
          <div className={`p-4 md:p-8 w-full max-w-7xl mx-auto ${focusedSession ? 'max-w-3xl' : ''}`}>
            {page === 'dashboard' && (
              <Dashboard data={data} onNavigate={(p) => setPage(p as PageId)} />
            )}
            {page === 'foco' && (
              <div className="space-y-6">
                <div>
                  <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Modo Foco</h1>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    Cronômetro livre ou Pomodoro 50/10, vinculado à matéria e ao tópico que você está estudando.
                  </p>
                </div>
                <TimerWidget data={data} />
                <SessionHistory data={data} update={update} />
              </div>
            )}
            {page === 'edital' && <Edital data={data} update={update} />}
            {page === 'ciclo' && <Ciclo data={data} update={update} />}
            {page === 'questoes' && <Questoes data={data} update={update} />}
            {page === 'revisoes' && <Revisoes data={data} update={update} />}
            {page === 'erros' && <CadernoErros data={data} update={update} />}
            {page === 'config' && (
              <Configuracoes data={data} replaceAll={replaceAll} resetAll={resetAll} dark={dark} toggleDark={() => setDark(!dark)} backend={backend} />
            )}
          </div>
        </main>
      </div>
      <MiniTimer />
    </div>
  );
}

function Brand({ collapsed }: { collapsed: boolean }) {
  return (
    <div className="flex items-center gap-3 h-16 px-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
      <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center shrink-0">
        <Flame className="w-5 h-5 text-white" />
      </div>
      {!collapsed && (
        <div className="min-w-0">
          <p className="font-bold text-slate-800 dark:text-slate-100 leading-tight">FocoConcurso</p>
          <p className="text-[11px] text-slate-400 dark:text-slate-500">Gestão de estudos</p>
        </div>
      )}
    </div>
  );
}

function NavButton({ item, active, collapsed, onClick, badge }: {
  item: { id: string; label: string; icon: React.ComponentType<{ className?: string }> };
  active: boolean; collapsed: boolean; onClick: () => void; badge?: number;
}) {
  const Icon = item.icon;
  return (
    <button onClick={onClick} title={collapsed ? item.label : undefined}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
        active
          ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30'
          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
      }`}>
      <Icon className="w-5 h-5 shrink-0" />
      {!collapsed && <span className="flex-1 text-left">{item.label}</span>}
      {badge !== undefined && !collapsed && (
        <span className={`badge text-[11px] ${active ? 'bg-white/20 text-white' : 'bg-rose-100 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400'}`}>{badge}</span>
      )}
    </button>
  );
}
