import { useCallback, useEffect, useState } from 'react';
import { isUnreachable } from '../lib/api';

/**
 * Runs an API call and keeps its state. `deps` behaves like a useEffect dependency list.
 */
export function useApiData(fetcher, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [unreachable, setUnreachable] = useState(false);

  const reload = async () => {
    setLoading(true);
    try {
      const payload = await fetcher();
      setData(payload?.data ?? payload);
      setError(null);
      setUnreachable(false);
    } catch (exception) {
      setError(exception.message);
      setUnreachable(isUnreachable(exception));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    fetcher()
      .then((payload) => {
        if (!active) return;
        setData(payload?.data ?? payload);
        setError(null);
        setUnreachable(false);
      })
      .catch((exception) => {
        if (!active) return;
        setError(exception.message);
        setUnreachable(isUnreachable(exception));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, loading, error, unreachable, reload, setData };
}

/**
 * Tracks the outcome of a one-off write (submit, approve, save) so screens can
 * show one notice instead of tracking a flag per form.
 */
export function useAction() {
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = useCallback(async (action, successText) => {
    setBusy(true);
    setNotice(null);
    try {
      const payload = await action();
      setNotice({ type: 'success', text: payload?.message || successText });
      return payload;
    } catch (exception) {
      setNotice({ type: 'error', text: exception.message });
      return null;
    } finally {
      setBusy(false);
    }
  }, []);

  return { notice, setNotice, busy, run };
}
