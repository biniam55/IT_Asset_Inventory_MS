'use client';

import { useServiceWorker } from '@/hooks/useServiceWorker';

/**
 * Thin client component whose sole purpose is registering the SW.
 * Rendered inside the server root layout.
 */
export function ServiceWorkerRegistrar() {
  useServiceWorker();
  return null;
}
