import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('dexie')) return 'vendor-db';
          if (id.includes('jszip') || id.includes('papaparse')) return 'vendor-backup';
          if (id.includes('jsbarcode') || id.includes('qrcode')) return 'vendor-codes';
        },
      },
    },
  },
  plugins: [
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'icons/smart-inventory.svg',
        'icons/smart-inventory-192.png',
        'icons/smart-inventory-512.png',
        'icons/smart-inventory-maskable-512.png',
        'icons/smart-inventory-apple-180.png',
      ],
      manifest: {
        id: '/',
        name: 'Smart Inventory Management',
        short_name: 'Smart Inventory',
        description: 'Kelola persediaan bisnis secara praktis dan lokal.',
        lang: 'id',
        theme_color: '#0b1844',
        background_color: '#f5f7fb',
        display: 'standalone',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: '/icons/smart-inventory-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/smart-inventory-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/smart-inventory-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: '/icons/smart-inventory.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest,woff2}'],
        maximumFileSizeToCacheInBytes: 2 * 1024 * 1024,
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
});
