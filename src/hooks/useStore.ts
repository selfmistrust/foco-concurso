import { useCallback, useEffect, useRef, useState } from 'react';
import { AppData } from '@/lib/types';
import { buildSampleData, clearRemote, EMPTY_DATA, fetchAll, saveAll } from '@/lib/store';
import { isSupabaseEnabled } from '@/lib/supabase';

const LOCAL_KEY = 'fococoncurso:data';
const SAVED_AT_KEY = 'fococoncurso:data-saved-at';
const LAST_SYNC_KEY = 'fococoncurso:data-last-sync';
const SEEN_KEY = 'fococoncurso:seen';

function hasData(data: AppData | null): data is AppData {
  return data !== null && Object.values(data).some((arr) => Array.isArray(arr) && arr.length > 0);
}

function loadLocal(): AppData | null {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    return raw ? (JSON.parse(raw) as AppData) : null;
  } catch {
    return null;
  }
}

function localSavedAt(): number {
  try {
    return Number(localStorage.getItem(SAVED_AT_KEY)) || 0;
  } catch {
    return 0;
  }
}

function lastSyncAt(): number {
  try {
    return Number(localStorage.getItem(LAST_SYNC_KEY)) || 0;
  } catch {
    return 0;
  }
}

function markSynced() {
  try {
    localStorage.setItem(LAST_SYNC_KEY, String(Date.now()));
  } catch { /* storage unavailable */ }
}

function saveLocal(data: AppData) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(data));
    localStorage.setItem(SAVED_AT_KEY, String(Date.now()));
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
        const isEmpty = !hasData(loaded);
        if (!isEmpty) {
          // Protect local changes that were not synced yet (debounce window,
          // network failure, closed tab): local wins when it is newer.
          const local = loadLocal();
          const localIsNewer = hasData(local) && lastSyncAt() > 0 && localSavedAt() > lastSyncAt();
          if (localIsNewer) {
            setBackend('supabase');
            setData(local);
            const ok = await saveAll(local);
            if (ok) markSynced();
            setLoading(false);
            return;
          }
          setBackend('supabase');
          setData(loaded);
          saveLocal(loaded);
          markSynced();
          setLoading(false);
          return;
        }
        // Empty remote: check local, else seed sample data
        const local = loadLocal();
        if (hasData(local)) {
          setBackend('supabase');
          setData(local);
          const ok = await saveAll(local);
          if (ok) markSynced();
          setLoading(false);
          return;
        }
        const sample = buildSampleData();
        setBackend('supabase');
        setData(sample);
        saveLocal(sample);
        const ok = await saveAll(sample);
        if (ok) markSynced();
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

  // Keep tabs in sync: another tab may have saved newer data locally.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== LOCAL_KEY || typeof event.newValue !== 'string') return;
      try {
        const next = JSON.parse(event.newValue) as AppData;
        dataRef.current = next;
        setData(next);
      } catch { /* ignore malformed data */ }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Debounced persistence
  const persist = useCallback((next: AppData) => {
    saveLocal(next);
    if (!isSupabaseEnabled) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      void saveAll(dataRef.current).then((ok) => {
        if (ok) {
          markSynced();
          setBackend('supabase');
        } else {
          setBackend('local');
        }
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
    if (isSupabaseEnabled) {
      const ok = await clearRemote();
      if (ok) markSynced();
    }
    localStorage.removeItem(LOCAL_KEY);
    localStorage.removeItem(SAVED_AT_KEY);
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
