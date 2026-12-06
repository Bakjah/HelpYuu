import { useCallback, useEffect, useMemo, useState } from 'react';
import { loadWorkerSnapshot } from '../lib/derive';
import { WorkerDataContext } from './useWorkerData';

export function WorkerDataProvider({ user, children }) {
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    try {
      setSnapshot(await loadWorkerSnapshot(user));
      setError(null);
    } catch (exception) {
      setError(exception.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    let active = true;

    loadWorkerSnapshot(user)
      .then((data) => {
        if (!active) return;
        setSnapshot(data);
        setLoading(false);
      })
      .catch((exception) => {
        if (!active) return;
        setError(exception.message);
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  const value = useMemo(() => ({ snapshot, loading, error, refresh }), [snapshot, loading, error, refresh]);

  return <WorkerDataContext.Provider value={value}>{children}</WorkerDataContext.Provider>;
}
