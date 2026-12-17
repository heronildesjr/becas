import swc from 'unplugin-swc'
import { defineConfig } from 'vitest/config'

// condição própria primeiro (fonte do shared); o restante repete o padrão de servidor do Vite
const condicoes = ['@becas/source', 'module', 'node', 'development']

export default defineConfig({
  // decorators e metadata de tipos para a injeÃ§Ã£o de dependÃªncia do Nest
  plugins: [swc.vite({ module: { type: 'es6' } })],
  resolve: { conditions: condicoes },
  ssr: { resolve: { conditions: condicoes } },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'test/**/*.test.ts'],
    // banco de teste compartilhado: um arquivo por vez
    fileParallelism: false,
    env: { TZ: 'America/Fortaleza', NODE_ENV: 'test' },
  },
})
