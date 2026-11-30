// Small helper every screen uses to load data:
//   const { data, error, loading, reload } = useApi(() => api.getStock(symbol), [symbol]);
// It re-runs when anything in `deps` changes, and ignores answers that arrive after the page moved on.
import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '@/api';

export function useApi<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | Error | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  // `load` is a new function every render, so only `deps` (and `tick` for reload) decide when to load again
  const run = useCallback(load, deps);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError(null);
    run()
      .then(d => { if (current) setData(d); })
      .catch(e => { if (current) setError(e); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [run, tick]);

  const reload = useCallback(() => setTick(t => t + 1), []);
  return { data, setData, error, loading, reload };
}