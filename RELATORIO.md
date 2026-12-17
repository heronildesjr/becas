# Relatório de execução

## Fase F0: Fundação e inventário do ambiente

Entregue:
- Repositório git com remoto `origin` (GitHub). Monorepo pnpm com `apps/api`, `apps/admin`, `packages/shared`, `packages/ui` e `tools/verificacoes`. Configuração base de TypeScript strict, ESLint (`noInlineConfig`, `--max-warnings 0`), Prettier e Vitest.
- Docker de desenvolvimento próprio, projeto Compose `becas`: Postgres 16 (bancos `becas` e `becas_test`), Redis e MinIO, só em loopback, nas portas 4712 a 4715.
- `deploy/INVENTARIO.md` com os comandos de inventário do servidor (sem SSH configurado, o levantamento fica para o humano).
- `DECISOES.md` com D-001 a D-039 e `EVOLUCOES.md` com os itens adiados.
- API NestJS 11 + Prisma 7:
  - healthcheck (`/api/health` e `/api/health/ready`);
  - auth do realm equipe: JWT de 15 min em memória e refresh rotativo em cookie httpOnly, com revogação de família;
  - papéis `ADMIN`, `ALMOXARIFE` e `ATENDENTE`, com negação por padrão;
  - usuários com proteção do último ADMIN;
  - seed idempotente do ADMIN inicial;
  - limite de tentativas no login e no refresh.
- `@becas/ui`:
  - tema monocromático com contraste medido por teste;
  - 18 primitives shadcn adaptados (pt-BR, sem `tw-animate-css`);
  - componentes de padrão: DataList, RowActions, ErroCarga, Field, wizard, PageHeader, EmptyState;
  - hooks de listagem na URL e proteção de descarte;
  - teste de design system.
- Admin React 19 + Vite 7:
  - login;
  - shell com menu por papel, busca Ctrl+K e menu da conta;
  - início vazio;
  - tela de usuários.
- Mapa de arquitetura de informação das fases seguintes em `docs/arquitetura-informacao.md`.
- Plano e contratos em `docs/planos/`. Críticas de UI em `docs/criticas/`. Script de capturas em `scripts/capturas.mjs`.

Validação: `pnpm -r typecheck && pnpm -r lint && pnpm -r test && pnpm -r build`, verde (exit 0 nas quatro etapas), rodada pela sessão principal depois das correções. Testes:

| Pacote | Testes |
|---|---|
| shared | 15 |
| ui | 114 |
| api | 75 (integração em Postgres real) |
| admin | 16 |
| verificacoes (fronteira) | 1 |
| **Total** | **221** |

Os testes da API exigem a infra Docker de pé (`pnpm infra:up`).

Decisões registradas: D-017 a D-039.

Crítica de UI (§1.9):
- **Nota:** 29/40 (Bom). Sem P0 nem P1. Relatórios em `docs/criticas/F0-resumo.md`, um arquivo por tela.
- **Método:** a skill `impeccable` fez duas avaliações isoladas. A primeira foi uma revisão de design com `heuristic-evaluation`, `information-architecture`, `taste-skill`, `emil-design-eng` e `web-design-engineer`; `web-design-guidelines` e `shadcn` foram aplicadas de memória. A segunda reuniu o detector e checagens com Playwright.
- **Corrigidos na fase (D-039):** os P2 e P3 de acessibilidade e de navegação baratos, a saber F0-UI-01 a 04, F0-USUARIOS-09 e 11, F0-SHELL-02 e F0-LOGIN-04.
- **Adiados:** os demais P2 e P3 foram para o `EVOLUCOES.md`. Os principais são o Início sem ação para ALMOXARIFE e ATENDENTE, "Gerar senha" no cadastro e a descrição do que cada papel permite.

Revisão de código (agente `revisor`):
- **Achados:** nenhum P0 nem P1.
- **Corrigidos:** os 3 P2 e os P3 baratos (F0-REV-01 a 08, 10 e 11). Eram eles:
  - 4xx que viravam 500;
  - `TRUST_PROXY` não exigido em produção;
  - busca que perdia o termo no Voltar;
  - texto com codificação corrompida;
  - login sem checagem de origem;
  - autorredefinição de senha;
  - regras do teste de design system;
  - `COOKIE_SECURE` fixo no exemplo.
- **Registrados:** F0-REV-09 entrou como D-038. F0-REV-12, 13 e 14 foram para o `EVOLUCOES.md`.

Fora do previsto / pendente:
- **Proxy do Vite:** em 7.x, a forma curta liga `changeOrigin` e quebrava refresh e logout. Corrigido com `changeOrigin: false` explícito.
- **Inventário do servidor:** não executado (sem SSH). Os comandos estão em `deploy/INVENTARIO.md` (ponto 1 do §5).
- **Bundle principal do admin:** cerca de 970 kB. O build avisa, mas não falha. Candidato a code-splitting numa fase futura.
- **Aviso de console em dev:** vem do `next-themes` 0.4.6 com React 19 ("script tag while rendering"). Não afeta o funcionamento.
- **Refresh rotativo com duas abas reais:** não conferido manualmente. Os testes cobrem a janela de 10 s no servidor.
- **Fluxo de git:** a F0 começou numa branch `fase/f0-fundacao` e foi trazida para a `main` por avanço rápido, sem commit de merge. Da F1 em diante, o trabalho vai direto na `main` (§1.1).

Como testar manualmente:
1. `pnpm install`.
2. Copiar `.env.example` para `.env` e preencher os segredos.
3. `pnpm infra:up`, `pnpm db:migrate` e `pnpm db:seed`.
4. `pnpm iniciar` e abrir `http://127.0.0.1:4711`.
5. Entrar com `SEED_ADMIN_EMAIL` e `SEED_ADMIN_SENHA` do `.env`.
6. Recarregar a página: a sessão continua.
7. Em Usuários: criar um ALMOXARIFE, editar, redefinir a senha dele e desativá-lo (pede confirmação).
8. Entrar como ALMOXARIFE: o menu não mostra "Administração", e `/usuarios` leva à tela de sem acesso.
9. Usar Ctrl+K e alternar o tema.
10. Sair.
11. `pnpm capturas` gera as capturas da crítica em `docs/criticas/capturas/F0/`.

Suposições [REVISAR]: D-018 (versões abaixo das `latest`), D-019 (Prisma 7), D-020 (snake_case, UUID v7), D-021 (estratégia de sessão), D-022 (argon2id e senha mínima de 10), D-023 (guard lê papel no banco), D-024 (contrato HTTP), D-025 (ADMIN por seed, sem recuperação por e-mail), D-030 (tela de usuários na F0), D-033 (portas e imagem `pgsty/minio`), D-034 (nome em variável, marca tipográfica), D-038 (access token vale até 15 min após logout ou troca de senha).
