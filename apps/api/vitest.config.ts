import swc from 'unplugin-swc'
import { defineConfig } from 'vitest/config'
import { urlBancoTeste } from './test/banco-teste'

// condição própria primeiro (fonte do shared); o restante repete o padrão de servidor do Vite
const condicoes = ['@becas/source', 'module', 'node', 'development']

export default defineConfig({
  // decorators e metadata de tipos para a injeção de dependência do Nest
  plugins: [swc.vite({ module: { type: 'es6' } })],
  resolve: { conditions: condicoes },
  ssr: { resolve: { conditions: condicoes } },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'test/**/*.test.ts'],
    globalSetup: ['test/setup-global.ts'],
    setupFiles: ['test/setup-arquivo.ts'],
    // banco de teste compartilhado: um arquivo por vez
    fileParallelism: false,
    // a API dos testes sempre usa o banco de teste, nunca o de desenvolvimento
    env: { TZ: 'America/Fortaleza', NODE_ENV: 'test', DATABASE_URL: urlBancoTeste() },
  },
})
