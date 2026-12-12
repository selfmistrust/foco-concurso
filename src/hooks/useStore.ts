import { useCallback, useEffect, useRef, useState } from 'react';
import { AppData } from '@/lib/types';
import { buildSampleData, clearRemote, EMPTY_DATA, fetchAll, saveAll } from '@/lib/store';
import { isSupabaseEnabled } from '@/lib/supabase';

const LOCAL_KEY = 'fococoncurso:data';
const SEEN_KEY = 'fococoncurso:seen';

function loadLocal(): AppData | null {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    return raw ? (JSON.parse(raw) as AppData) : null;
  } catch {
    return null;
  }
}

function saveLocal(data: AppData) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(data));
  } catch (e) {
    console.error('localStorage save failed:', e);
  }
}

export function useStore() {
  const [data, setData] = useState<AppData>(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [backend, setBackend] = useState<'supabase' | 'local'>(isSupabaseEnabled ? 'supabase' : 'local');
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dataRef = useRef(data);
  dataRef.current = data;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let loaded: AppData | null = null;
      if (isSupabaseEnabled) {
        loaded = await fetchAll();
      }
      if (cancelled) return;
      if (loaded) {
        const isEmpty = Object.values(loaded).every((arr) => !Array.isArray(arr) || arr.length === 0);
        if (!isEmpty) {
          setBackend('supabase');
          setData(loaded);
          saveLocal(loaded);
          setLoading(false);
          return;
        }
        // Empty remote: check local, else seed sample data
        const local = loadLocal();
        if (local && Object.values(local).some((arr) => Array.isArray(arr) && arr.length > 0)) {
          setBackend('supabase');
          setData(local);
          await saveAll(local);
          setLoading(false);
          return;
        }
        const sample = buildSampleData();
        setBackend('supabase');
        setData(sample);
        saveLocal(sample);
        await saveAll(sample);
        setLoading(false);
        return;
      }
      // No Supabase: localStorage fallback
      setBackend('local');
      const local = loadLocal();
      if (local) {
        setData(local);
      } else if (!localStorage.getItem(SEEN_KEY)) {
        setData(buildSampleData());
        localStorage.setItem(SEEN_KEY, '1');
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Debounced persistence
  const persist = useCallback((next: AppData) => {
    saveLocal(next);
    if (!isSupabaseEnabled) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      void saveAll(dataRef.current).then((ok) => {
        if (!ok) setBackend('local');
      });
    }, 1200);
  }, []);

  const update = useCallback(
    (fn: (prev: AppData) => AppData) => {
      setData((prev) => {
        const next = fn(prev);
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const resetAll = useCallback(async () => {
    if (isSupabaseEnabled) await clearRemote();
    localStorage.removeItem(LOCAL_KEY);
    localStorage.setItem(SEEN_KEY, '1');
    setData(EMPTY_DATA);
  }, []);

  const replaceAll = useCallback(
    (next: AppData) => {
      setData(next);
      persist(next);
    },
    [persist],
  );

  return { data, update, replaceAll, resetAll, loading, backend };
}
