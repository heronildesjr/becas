# syntax=docker/dockerfile:1
# Imagens de produção do gestao-becas. Contexto de build: a raiz do repositório.
#
#   alvo `api`: API NestJS. A mesma imagem roda as migrations (`prisma migrate deploy`), a criação do
#               primeiro ADMIN e a conferência do estoque, por isso leva as devDependencies da API
#               (prisma e tsx). Decisão D-117.
#   alvo `web`: admin estático servido por um Caddy interno, que também repassa /api para a API.

ARG NODE_IMAGEM=node:24-bookworm-slim
ARG CADDY_IMAGEM=caddy:2.10-alpine

FROM ${NODE_IMAGEM} AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    CI=true
RUN corepack enable
WORKDIR /repo

# ---------------------------------------------------------------------------------------------- API
FROM base AS api-build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api
# Só a API e o que ela usa (o shared). O postinstall da API roda `prisma generate`, que não precisa
# de banco.
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter "@becas/api..."
RUN pnpm --filter @becas/shared build && pnpm --filter @becas/api build

FROM base AS api
ENV NODE_ENV=production \
    TZ=America/Fortaleza
COPY --from=api-build --chown=node:node /repo /repo
USER node
WORKDIR /repo/apps/api
EXPOSE 4710
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=4 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.API_PORT||4710)+'/api/health/ready').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "dist/main.js"]

# ---------------------------------------------------------------------------------------------- WEB
FROM base AS web-build
ARG VITE_APP_NOME="Gestão de Becas"
ENV VITE_APP_NOME=${VITE_APP_NOME}
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc tsconfig.base.json ./
COPY packages/shared packages/shared
COPY packages/ui packages/ui
COPY apps/admin apps/admin
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter "@becas/admin..."
RUN pnpm --filter @becas/shared build && pnpm --filter @becas/admin build

FROM ${CADDY_IMAGEM} AS web
COPY deploy/web/Caddyfile /etc/caddy/Caddyfile
COPY --from=web-build /repo/apps/admin/dist /srv/admin
EXPOSE 80
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=4 \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1/saude"]
