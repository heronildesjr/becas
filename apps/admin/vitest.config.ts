import { fileURLToPath } from 'node:url'
import { defaultClientConditions, defaultServerConditions } from 'vite'
import { defineConfig } from 'vitest/config'

const alias = { '@': fileURLToPath(new URL('./src', import.meta.url)) }

export default defineConfig({
  resolve: { alias, conditions: ['@becas/source', ...defaultClientConditions] },
  ssr: { resolve: { conditions: ['@becas/source', ...defaultServerConditions] } },
  test: { environment: 'node', include: ['src/**/*.test.{ts,tsx}'] },
})
