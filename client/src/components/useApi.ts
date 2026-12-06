import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '@/api';

export function useApi<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | Error | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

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