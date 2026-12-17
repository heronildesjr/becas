# Gestão de Becas

Sistema de gestão de becas: almoxarifado primeiro, locação depois. Monorepo pnpm com
`apps/api` (NestJS), `apps/admin` (Vite + React), `packages/shared` (schemas Zod),
`packages/ui` (design system) e `tools/verificacoes`.

Requisitos: Node 24 ou superior, pnpm 9.15.9 e Docker com Compose.

## Como subir o ambiente de desenvolvimento

1. Instalar dependências: `pnpm install`.
2. Criar o `.env` a partir do `.env.example` e trocar todos os valores `troque-...` por segredos
   aleatórios (o `.env` nunca é commitado). Exemplo para o segredo do JWT:
   `openssl rand -base64 48`.
3. Subir a infra (Postgres, Redis e MinIO, projeto Compose `becas`, portas 4712 a 4715 em
   `127.0.0.1`): `pnpm infra:up`. O banco `becas_test` é criado na primeira subida.
4. Aplicar as migrations: `pnpm db:migrate`.
5. Rodar o seed: `pnpm db:seed`. Ele sempre cria o administrador inicial (lê `SEED_ADMIN_*` do
   `.env`) e, com `SEED_CATALOGO_EXEMPLO=true`, também o catálogo de exemplo (3 grades, 5 tipos de
   peça, 5 modelos, 25 variantes e 2 kits). O seed só cria o que falta e nunca altera registro
   existente: rodar de novo é seguro, mas em um catálogo já editado ele pode acrescentar itens do
   exemplo que você apagou ou renomeou. Rode `pnpm --filter @becas/shared build` antes, pois o
   seed lê o `dist` do shared.
6. Iniciar API e admin: `pnpm iniciar`. API em `http://127.0.0.1:4710`, admin em
   `http://127.0.0.1:4711`.
7. Validar tudo: `pnpm validar` (equivale a `pnpm -r typecheck && pnpm -r lint && pnpm -r test && pnpm -r build`).

Atenção: `pnpm -r test` exige a infra de pé (`pnpm infra:up`), porque os testes de integração da
API usam o Postgres real, no banco `becas_test`.

Para parar a infra: `pnpm infra:down` (os volumes são preservados).

## Documentos

- `CONTEXT.md` e `INSTRUCTIONS.md`: contexto do domínio e regras de execução.
- `DECISOES.md` e `EVOLUCOES.md`: decisões e ideias futuras (somente acréscimo).
- `deploy/INVENTARIO.md`: roteiro de inventário do servidor.
