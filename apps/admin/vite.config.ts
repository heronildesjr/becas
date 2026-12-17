import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defaultClientConditions, defineConfig } from 'vite'

// A forma curta (só a URL) liga changeOrigin por padrão no Vite. Aqui ele fica desligado de
// propósito: o Host precisa chegar intacto para a checagem de Origin do refresh e do logout.
const proxyApi = { target: 'http://127.0.0.1:4710', changeOrigin: false }

export default defineConfig({
  envDir: '../../',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    conditions: ['@becas/source', ...defaultClientConditions],
  },
  server: {
    host: '127.0.0.1',
    port: 4711,
    strictPort: true,
    proxy: { '/api': proxyApi },
  },
  preview: {
    host: '127.0.0.1',
    port: 4711,
    strictPort: true,
    proxy: { '/api': proxyApi },
  },
})
