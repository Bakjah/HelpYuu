import { useCallback, useEffect, useRef, useState } from 'react';
import { api, isUnreachable } from '../lib/api';

const POLL_MS = 20000;

/**
 * Watches whether the backend is still answering. The first check runs
 * immediately so a landing page opened while the server is down says so
 * straight away, and the interval catches a server that dies mid-session.
 */
export function useHealthCheck(onRecover) {
  const [offline, setOffline] = useState(false);
  const wasOffline = useRef(false);
  const recoverRef = useRef(onRecover);

  useEffect(() => {
    recoverRef.current = onRecover;
  }, [onRecover]);

  const check = useCallback(async () => {
    try {
      await api.health();
      setOffline(false);

      if (wasOffline.current) {
        wasOffline.current = false;
        recoverRef.current?.();
      }
    } catch (exception) {
      if (isUnreachable(exception)) {
        wasOffline.current = true;
        setOffline(true);
      }
    }
  }, []);

  useEffect(() => {
    const initial = setTimeout(check, 0);
    const timer = setInterval(check, POLL_MS);
    const onFocus = () => check();

    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onFocus);

    return () => {
      clearTimeout(initial);
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onFocus);
    };
  }, [check]);

  return { offline, check };
}
