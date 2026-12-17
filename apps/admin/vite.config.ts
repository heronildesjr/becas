import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defaultClientConditions, defineConfig } from 'vite'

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
    // Sem changeOrigin: o Host precisa chegar intacto para a checagem de Origin da API.
    proxy: { '/api': 'http://127.0.0.1:4710' },
  },
  preview: {
    host: '127.0.0.1',
    port: 4711,
    strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:4710' },
  },
})
