'use client';

import { WifiOff } from 'lucide-react';

export default function OfflinePage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="text-center">
        <div className="flex justify-center mb-4">
          <WifiOff className="h-16 w-16 text-slate-300" />
        </div>
        <h1 className="text-2xl font-semibold text-slate-800 mb-2">You are offline</h1>
        <p className="text-slate-500 mb-6 max-w-sm">
          No internet connection detected. Data you enter will be saved locally and synced
          automatically when you are back online.
        </p>
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2 bg-blue-700 text-white rounded-md text-sm font-medium hover:bg-blue-800 transition-colors"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
