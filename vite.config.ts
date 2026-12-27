import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'A-SIX',
        short_name: 'A-SIX',
        description: 'Aplikasi kelas A6, Teknik Informatika UMI',
        lang: 'id',
        id: '/',
        start_url: '/',
        display: 'standalone',
        orientation: 'portrait',
        /* layar bawaan HP; harus sama dengan bingkai pertama di pembuka.js */
        background_color: '#16171d',
        theme_color: '#16171d',
        icons: [
          { src: '/ikon/ikon-192.png?v=2', sizes: '192x192', type: 'image/png' },
          { src: '/ikon/ikon-512.png?v=2', sizes: '512x512', type: 'image/png' },
          /* Android memilih yang terdekat di atas ukuran idealnya: 432 untuk layar utama, 768 untuk layar pembuka */
          { src: '/ikon/penuh-432.png', sizes: '432x432', type: 'image/png', purpose: 'maskable' },
          { src: '/ikon/buka-768.png', sizes: '768x768', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,webp}', 'assets/*-latin-{opsz,wght}-normal*.woff2'],
        /* data kelas dan file APK selalu diambil dari server, tidak pernah dari simpanan */
        navigateFallbackDenylist: [/^\/api\//, /^\/unduh\//],
        importScripts: ['/notif-sw.js'],
        /* gambar mata kuliah semua semester terlalu banyak untuk diunduh sekaligus: disimpan begitu pernah dilihat */
        globIgnores: ['notif-sw.js', 'aset/matkul/**'],
        runtimeCaching: [{
          urlPattern: ({ url }) => url.pathname.startsWith('/aset/matkul/'),
          handler: 'StaleWhileRevalidate',
          options: { cacheName: 'matkul', expiration: { maxEntries: 60 }, cacheableResponse: { headers: { 'Content-Type': 'image/webp' } } },
        }],
      },
    }),
  ],
  server: { port: Number(process.env.PORT_WEB ?? 5173), strictPort: true, proxy: { '/api': { target: `http://127.0.0.1:${process.env.PORT ?? 8788}`, changeOrigin: false } } },
})
