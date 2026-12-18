'use client';

import * as React from 'react';

/**
 * Track browser online/offline status.
 * Returns the current status and fires callbacks on change.
 */
export function useNetworkStatus(): {
  isOnline: boolean;
  wasOffline: boolean;
} {
  const [isOnline, setIsOnline] = React.useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  // True for one render cycle when the connection is restored — used to trigger sync
  const [wasOffline, setWasOffline] = React.useState(false);
  const wasOfflineRef = React.useRef(false);

  React.useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (wasOfflineRef.current) {
        setWasOffline(true);
        // Reset wasOffline after one cycle
        setTimeout(() => setWasOffline(false), 100);
      }
      wasOfflineRef.current = false;
    };

    const handleOffline = () => {
      setIsOnline(false);
      wasOfflineRef.current = true;
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return { isOnline, wasOffline };
}
