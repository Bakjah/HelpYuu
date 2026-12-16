import { useEffect, useRef } from 'react';

export const REFRESH_INTERVALS = {
  live: 8000,
  fast: 12000,
  normal: 20000,
  slow: 45000,
};

/**
 * Polls `refresh` so screens pick up new jobs, offers, and messages on their
 * own instead of waiting for the user to reload the page.
 *
 * Polling pauses while the tab sits in the background or the browser reports no
 * connection, and it fires right away when the user comes back so a stale tab
 * never lingers.
 */
export function useAutoRefresh(refresh, interval = REFRESH_INTERVALS.normal, { enabled = true } = {}) {
  const refreshRef = useRef(refresh);
  const running = useRef(false);

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    if (!enabled || !interval) return undefined;

    let timer = null;

    const tick = async () => {
      if (running.current) return;
      if (document.visibilityState !== 'visible') return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

      running.current = true;

      try {
        await refreshRef.current?.();
      } finally {
        running.current = false;
      }
    };

    const stop = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };

    const start = () => {
      stop();
      timer = setInterval(tick, interval);
    };

    const onWake = () => {
      if (document.visibilityState === 'visible') tick();
    };

    start();

    document.addEventListener('visibilitychange', onWake);
    window.addEventListener('focus', onWake);
    window.addEventListener('online', onWake);

    return () => {
      stop();
      document.removeEventListener('visibilitychange', onWake);
      window.removeEventListener('focus', onWake);
      window.removeEventListener('online', onWake);
    };
  }, [enabled, interval]);
}
