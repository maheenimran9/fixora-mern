import { useEffect, useRef, useState, useCallback } from 'react';
import { subscribeRealtimeEvents } from '../services/socketClient';

/**
 * useLive(loader, { interval, deps })
 * Runs `loader` on mount, then keeps data fresh:
 *  - instantly when a Socket.IO event arrives (hosts that support WebSockets)
 *  - every `interval` ms while the tab is visible (Vercel / serverless fallback)
 *  - when the tab regains focus
 * Returns { loading, refreshing, error, reload, updatedAt }.
 */
export function useLive(loader, { interval = 6000, deps = [], enabled = true } = {}) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState(null);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const busy = useRef(false);

  const run = useCallback(async (silent = true) => {
    if (busy.current) return;
    busy.current = true;
    if (!silent) setRefreshing(true);
    try {
      await loaderRef.current();
      setError('');
      setUpdatedAt(Date.now());
    } catch (e) {
      setError(e?.message || 'Could not refresh.');
    } finally {
      busy.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    run(true);
    const tick = () => {
      if (document.visibilityState === 'visible') run(true);
    };
    const timer = interval > 0 ? setInterval(tick, interval) : null;
    const onVis = () => document.visibilityState === 'visible' && run(true);
    document.addEventListener('visibilitychange', onVis);
    const unsub = subscribeRealtimeEvents({
      onNotification: () => run(true),
      onBookingCreated: () => run(true),
      onBookingStatusUpdated: () => run(true),
      onProviderVerificationUpdated: () => run(true),
      onReconnect: () => run(true)
    });
    return () => {
      if (timer) clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
      unsub?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, interval, run, ...deps]);

  return { loading, refreshing, error, updatedAt, reload: () => run(false) };
}
