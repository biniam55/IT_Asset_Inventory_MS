import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Output as standalone for Docker deployment
  output: 'standalone',

  // Disable x-powered-by header
  poweredByHeader: false,

  // Allow images from same host
  images: {
    unoptimized: true,
  },

  // Turbopack CSS config (Tailwind v4)
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
