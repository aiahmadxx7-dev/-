import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'icon.svg',
          'offline.html',
        ],
        manifest: {
          id: '/',
          name: 'إنجاز | العاصمة',
          short_name: 'إنجاز',
          description:
            'منظومة إنجاز بالعاصمة لمتابعة الدوام المرن والعادي وبصمة المعلمين ودليل الإجازات وسجل الإنجازات والمهام اليومية.',
          theme_color: '#059669',
          background_color: '#0f172a',
          display: 'standalone',
          display_override: ['window-controls-overlay', 'standalone', 'minimal-ui'],
          orientation: 'any',
          start_url: '/',
          scope: '/',
          lang: 'ar',
          dir: 'rtl',
          categories: ['productivity', 'utilities', 'education'],
          prefer_related_applications: false,
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/apple-touch-icon.png',
              sizes: '180x180',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
          screenshots: [
            {
              src: '/screenshots/mobile-home.png',
              sizes: '720x1280',
              type: 'image/png',
              form_factor: 'narrow',
              label: 'الواجهة الرئيسية لتطبيق إنجاز على الهاتف',
            },
            {
              src: '/screenshots/desktop-home.png',
              sizes: '1280x720',
              type: 'image/png',
              form_factor: 'wide',
              label: 'لوحة متابعة الدوام والإنجازات على الشاشات الكبيرة',
            },
          ],
          shortcuts: [
            {
              name: 'بصمة الحضور والانصراف',
              short_name: 'البصمة',
              description: 'فتح حاسبة وسجل الدوام المرن والحضور اليومي',
              url: '/?tab=attendance',
              icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'بصمة ودوام المعلمين',
              short_name: 'المعلمين',
              description: 'جدول أوقات الدوام العادي والمرن ورمضان لجميع المراحل',
              url: '/?tab=teacherAttendance',
              icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'دليل الإجازات والمهام',
              short_name: 'الإجازات',
              description: 'استعراض أنواع الإجازات والضوابط والمهام اليومية',
              url: '/?tab=leaves',
              icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
            },
          ],
        },
        workbox: {
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          importScripts: ['/sw-notifications.js'],
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          navigateFallback: null,
          navigateFallbackDenylist: [
            /^\/api\//,
            /^\/privacy/,
            /^\/support/,
            /^\/help/,
            /^\/delete-account/,
            /^\/\.well-known\//,
          ],
          // Precache ONLY lightweight static shell assets; keep HTML navigations NetworkFirst so deployments never serve stale index.html
          globPatterns: ['offline.html', 'manifest.webmanifest', 'icon.svg'],
          runtimeCaching: [
            {
              urlPattern: ({ request }) => request.mode === 'navigate',
              handler: 'NetworkFirst',
              options: {
                cacheName: 'injaz-pages-v2',
                networkTimeoutSeconds: 4,
                expiration: {
                  maxEntries: 15,
                  maxAgeSeconds: 60 * 60 * 24 * 7,
                },
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
            {
              urlPattern: /\/assets\/.*\.(?:js|css)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'injaz-hashed-assets-v2',
                expiration: {
                  maxEntries: 80,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
            {
              urlPattern: /\.(?:png|jpg|jpeg|svg|webp|ico)$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'injaz-images-v1',
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 15,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 15,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      sourcemap: false,
      cssMinify: true,
      reportCompressedSize: false,
      rollupOptions: {
        output: {
          entryFileNames: 'assets/e-[hash].js',
          chunkFileNames: 'assets/c-[hash].js',
          assetFileNames: 'assets/a-[hash][extname]',
        },
      },
    },
    esbuild: {
      drop: ['debugger' as const],
      legalComments: 'none' as const,
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
