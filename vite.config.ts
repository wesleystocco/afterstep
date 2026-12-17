/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serve em /afterstep/; na Vercel (VERCEL=1 no build) o site fica na raiz.
const BASE = process.env.VERCEL ? '/' : '/afterstep/';

export default defineConfig({
  base: BASE,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'logo.svg'],
      manifest: {
        name: 'AFTERSTEP',
        short_name: 'AFTERSTEP',
        lang: 'pt-BR',
        display: 'standalone',
        background_color: '#090A0C',
        theme_color: '#090A0C',
        start_url: BASE,
        scope: BASE,
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,woff}'],
        navigateFallback: `${BASE}index.html`,
        cleanupOutdatedCaches: true,
        // Fotos ficam fora da instalação (pesariam ~0,9 MB) e são guardadas na primeira vez que aparecem.
        runtimeCaching: [{
          urlPattern: ({ request }) => request.destination === 'image',
          handler: 'CacheFirst',
          options: { cacheName: 'afterstep-images', expiration: { maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 180 } },
        }],
      },
      devOptions: { enabled: false },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['src/test-setup.ts'],
    exclude: ['tests/rls/**', 'node_modules/**'],
  },
});
