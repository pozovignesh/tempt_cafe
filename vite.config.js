import os from 'node:os';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
const VIRTUAL_ADAPTER_REGEX = /vethernet|wsl|vmware|virtualbox|hyper-v|docker|loopback/i;
/** Auto-detect the machine's active LAN IPv4 addresses (prioritizing physical Wi-Fi / Ethernet). */
function getLocalIpv4Addresses() {
    const interfaces = os.networkInterfaces();
    const physical = [];
    const fallback = [];
    for (const [name, entries] of Object.entries(interfaces)) {
        if (!entries)
            continue;
        for (const entry of entries) {
            const isIpv4 = entry.family === 'IPv4' || entry.family === 4;
            if (!isIpv4 || entry.internal)
                continue;
            if (VIRTUAL_ADAPTER_REGEX.test(name)) {
                fallback.push(entry.address);
            }
            else {
                physical.push(entry.address);
            }
        }
    }
    return [...physical, ...fallback];
}
/** Vite plugin that exposes both localhost and auto-detected LAN IP URLs cleanly on startup. */
function autoHostBannerPlugin() {
    const attachBanner = (server) => {
        server.httpServer?.once('listening', () => {
            const address = server.httpServer?.address();
            const port = typeof address === 'object' && address ? address.port : 5173;
            const ips = getLocalIpv4Addresses();
            setTimeout(() => {
                console.log('\n  TemptCafe POS Server Ready:');
                console.log(`  • Localhost : http://localhost:${port}/`);
                if (ips.length > 0) {
                    ips.forEach((ip) => {
                        console.log(`  • Network IP: http://${ip}:${port}/`);
                        console.log(`  • Kitchen KDS: http://${ip}:${port}/?view=kds`);
                    });
                }
                else {
                    console.log('  • Network IP: (offline — localhost only)');
                }
                console.log('');
            }, 60);
        });
    };
    return {
        name: 'temptcafe-auto-host-banner',
        configureServer: attachBanner,
        configurePreviewServer: attachBanner,
    };
}
const detectedIps = getLocalIpv4Addresses();
const primaryIp = detectedIps[0] ?? 'localhost';
export default defineConfig({
    plugins: [
        react(),
        autoHostBannerPlugin(),
        VitePWA({
            registerType: 'prompt',
            injectRegister: 'auto',
            includeAssets: ['logo.png', 'icons/*.png'],
            manifest: {
                name: 'TemptCafe POS',
                short_name: 'TemptCafe',
                description: 'TemptCafe POS Billing & Kitchen Management',
                start_url: './',
                scope: './',
                display: 'standalone',
                background_color: '#ffffff',
                theme_color: '#18181b',
                icons: [
                    { src: './icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
                    { src: './icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
                    { src: './icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
                ],
            },
            workbox: {
                globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,webmanifest}'],
                // The 5.8 MB logo is too large to precache; it is cached at runtime instead.
                globIgnores: ['**/temptlogo.JPG'],
                navigateFallback: 'index.html',
                navigateFallbackDenylist: [/^\/api\//],
                cleanupOutdatedCaches: true,
                maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
                runtimeCaching: [
                    {
                        urlPattern: ({ url }) => url.pathname.startsWith('/api/') && url.pathname !== '/api/bootstrap' && !url.pathname.startsWith('/api/sales/'),
                        handler: 'NetworkOnly',
                    },
                    {
                        urlPattern: ({ url }) => url.pathname === '/api/bootstrap' || url.pathname.startsWith('/api/sales/'),
                        handler: 'NetworkFirst',
                        options: {
                            cacheName: 'temptcafe-api-reads',
                            networkTimeoutSeconds: 4,
                            expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 },
                            cacheableResponse: { statuses: [200] },
                        },
                    },
                    {
                        urlPattern: ({ request }) => request.destination === 'image',
                        handler: 'CacheFirst',
                        options: {
                            cacheName: 'temptcafe-images',
                            expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 30 },
                            cacheableResponse: { statuses: [200] },
                        },
                    },
                    {
                        urlPattern: ({ request }) => request.destination === 'font',
                        handler: 'CacheFirst',
                        options: {
                            cacheName: 'temptcafe-fonts',
                            expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
                            cacheableResponse: { statuses: [200] },
                        },
                    },
                ],
            },
        }),
    ],
    // Absolute base on Vercel/Netlify so SPA deep links (e.g. /login) resolve assets correctly;
    // relative base keeps Electron, Capacitor, & LAN access working.
    base: (process.env.VERCEL || process.env.NETLIFY) ? '/' : './',
    define: {
        'import.meta.env.VITE_LOCAL_IP': JSON.stringify(primaryIp),
    },
    optimizeDeps: {
        include: ['react', 'react-dom', 'antd', '@ant-design/icons', 'dayjs', '@microsoft/signalr'],
    },
    build: {
        rollupOptions: {
            output: {
                manualChunks(id) {
                    if (id.includes('node_modules/@microsoft/signalr')) {
                        return 'vendor-realtime';
                    }
                    if (id.includes('node_modules/antd') || id.includes('node_modules/@ant-design') || id.includes('node_modules/rc-')) {
                        return 'vendor-antd';
                    }
                    if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/') || id.includes('node_modules/scheduler/')) {
                        return 'vendor-react';
                    }
                },
            },
        },
    },
    server: {
        host: '0.0.0.0', // Binds localhost + all LAN IPv4 addresses automatically
        port: 5173,
        strictPort: false,
        cors: true,
        proxy: {
            '/api': {
                target: 'http://localhost:4000',
                changeOrigin: true,
            },
        },
        hmr: {
            protocol: 'ws',
        },
    },
    preview: {
        host: '0.0.0.0',
        port: 4173,
        strictPort: false,
        cors: true,
        proxy: {
            '/api': {
                target: 'http://localhost:4000',
                changeOrigin: true,
            },
        },
    },
});
