import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/swarasetu-icon.svg', 'icons/swarasetu-maskable.svg'],
      manifest: {
        name: 'SwaraSetu',
        short_name: 'SwaraSetu',
        description: 'Offline-first speaking and learning partner that adapts to each child’s voice',
        theme_color: '#2F6F6D',
        background_color: '#FAF6F0',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: '/icons/swarasetu-icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
          {
            src: '/icons/swarasetu-maskable.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,woff,json,wasm,task}'],
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        runtimeCaching: [],
      },
    }),
  ],
  build: {
    target: 'es2020',
  },
});
