import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ServiceWorkerRegistrar } from '@/components/common/ServiceWorkerRegistrar';

export const metadata: Metadata = {
  title: 'IT Asset Inventory',
  description: 'Enterprise IT Asset Inventory Management System',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'IT Asset Inventory',
  },
};

export const viewport: Viewport = {
  themeColor: '#1d4ed8',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <head>
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
      </head>
      <body className="h-full antialiased bg-slate-50 text-slate-900">
        <ServiceWorkerRegistrar />
        {children}
      </body>
    </html>
  );
}
