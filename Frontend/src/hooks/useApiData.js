import { useCallback, useEffect, useRef, useState } from 'react';
import { isUnreachable } from '../lib/api';
import { useAutoRefresh } from './useAutoRefresh';

export { REFRESH_INTERVALS } from './useAutoRefresh';

/**
 * Runs an API call and keeps its state. `deps` behaves like a useEffect dependency list.
 * `interval` turns on background polling so the screen keeps itself current.
 */
export function useApiData(fetcher, deps = [], { interval = 0 } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [unreachable, setUnreachable] = useState(false);

  const fetcherRef = useRef(fetcher);

  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  const applyPayload = useCallback((payload) => {
    setData(payload?.data ?? payload);
    setError(null);
    setUnreachable(false);
  }, []);

  const applyError = useCallback((exception) => {
    setError(exception.message);
    setUnreachable(isUnreachable(exception));
  }, []);

  /** Background refresh: swaps the data in without flashing a loading state. */
  const refresh = useCallback(async () => {
    try {
      applyPayload(await fetcherRef.current());
    } catch (exception) {
      applyError(exception);
    }
  }, [applyPayload, applyError]);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      applyPayload(await fetcherRef.current());
    } catch (exception) {
      applyError(exception);
    } finally {
      setLoading(false);
    }
  }, [applyPayload, applyError]);

  useEffect(() => {
    let active = true;

    fetcherRef.current()
      .then((payload) => {
        if (!active) return;
        applyPayload(payload);
      })
      .catch((exception) => {
        if (!active) return;
        applyError(exception);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useAutoRefresh(refresh, interval, { enabled: Boolean(interval) });

  return { data, loading, error, unreachable, reload, refresh, setData };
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
