import { defineConfig } from 'prisma/config'

try {
  process.loadEnvFile('../../.env')
} catch {
  // sem .env (CI, container): as variáveis vêm do ambiente
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Tolerante de propósito: o `prisma generate` do postinstall roda sem banco.
  datasource: { url: process.env.DATABASE_URL ?? '' },
})
