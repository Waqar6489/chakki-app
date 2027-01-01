import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
// A fixed address: on another port the browser shows a different, empty database.
export default defineConfig({ server: { port: 5173, strictPort: true }, preview: { port: 4173, strictPort: true }, plugins: [react(), VitePWA({ registerType: 'prompt', workbox: { globPatterns: ['**/*.{js,css,html,png,woff2}'] },
  manifest: { name: 'E-Chakki Khata', short_name: 'E-Chakki', description: 'Har Dane Ka Mukammal Hisab', display: 'standalone', start_url: '/', theme_color: '#03561C', background_color: '#FEF9E6',
    icons: [...[192, 512].map(s => ({ src: `icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose: 'any' })), { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] } })] });
