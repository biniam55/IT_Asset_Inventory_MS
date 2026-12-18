'use client';

import { useEffect } from 'react';

/**
 * Register the Service Worker on mount.
 * Only runs in browsers that support Service Workers.
 */
export function useServiceWorker() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('serviceWorker' in navigator)) return;

    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((registration) => {
        console.log('[SW] Registered — scope:', registration.scope);

        // Check for updates on each app load
        registration.update().catch(() => {/* silent */});
      })
      .catch((err) => {
        console.error('[SW] Registration failed:', err);
      });
  }, []);
}
