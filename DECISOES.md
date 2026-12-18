# DECISOES.md

Registro de decisões do gestao-becas. Somente acréscimo: uma decisão nunca é apagada nem reescrita;
se mudar, uma nova decisão a substitui e cita o ID anterior.

Formato de cada seção: `## D-0XX: título`, depois os campos Decisão, Motivo, Alternativa descartada,
Fase e Marca.

`[REVISAR]` na Marca indica decisão cara de reverter (schema, contrato da API, segurança) ou
suposição sobre pergunta em aberto do `CONTEXT.md`: ela entra na lista de validação humana do
relatório final.

D-001 a D-016 vêm da semente em `CONTEXT.md` §5.

## D-001: Sistema separado do Fotuni; compartilha só o servidor

- Decisão: Sistema separado do Fotuni; compartilha só o servidor
- Motivo: Produto e ciclo de vida independentes; portável
- Alternativa descartada: Módulo do Fotuni/FotoManager
- Fase: semente (CONTEXT §5), vigente desde a F0
- Marca: -

## D-002: Single-tenant

- Decisão: Single-tenant
- Motivo: Um único operador; multitenancy dobraria o custo de autorização
- Alternativa descartada: `tenantId` em tudo
- Fase: semente (CONTEXT §5), vigente desde a F0
- Marca: -

## D-003: Reserva por variante; unidade vinculada na separação

- Decisão: Reserva por variante; unidade vinculada na separação
- Motivo: Um algoritmo para os dois modos de rastreio; trocar peça não quebra reserva
- Alternativa descartada: Reservar unidade no checkout
- Fase: semente (CONTEXT §5), vigente desde a F0
- Marca: -

## D-004: Rastreio `UNITARIO`/`QUANTIDADE` por tipo de peça

- Decisão: Rastreio `UNITARIO`/`QUANTIDADE` por tipo de peça
- Motivo: Histórico individual só onde compensa etiquetar
- Alternativa descartada: Tudo unitário / tudo por quantidade
- Fase: semente (CONTEXT §5), vigente desde a F0
- Marca: -

## D-005: Período em datas (`daterange`)

- Decisão: Período em datas (`daterange`)
- Motivo: Operação diária; elimina bug de fuso
- Alternativa descartada: `tstzrange`
- Fase: semente (CONTEXT §5), vigente desde a F0
- Marca: -

## D-006: Pagamento atrás de `PaymentGateway`; registro manual primeiro

- Decisão: Pagamento atrás de `PaymentGateway`; registro manual primeiro
- Motivo: Gateway indefinido
- Alternativa descartada: Integrar gateway cedo
- Fase: semente (CONTEXT §5), vigente desde a F0
- Marca: -

## D-007: Insights em SQL, sem LLM

- Decisão: Insights em SQL, sem LLM
- Motivo: Determinístico e auditável
- Alternativa descartada: Resumo por IA no MVP
- Fase: semente (CONTEXT §5), vigente desde a F0
- Marca: -

## D-008: Nenhuma integração com Fotuni/FotoManager; se houver, via adapter e nova decisão

- Decisão: Nenhuma integração com Fotuni/FotoManager; se houver, via adapter e nova decisão
- Motivo: Preserva D-001
- Alternativa descartada: Leitura direta de banco alheio
- Fase: semente (CONTEXT §5), vigente desde a F0
- Marca: -

## D-009: Portal e admin como apps separados

- Decisão: Portal e admin como apps separados
- Motivo: Realms distintos; portal só nasce na F8
- Alternativa descartada: SPA único
- Fase: semente (CONTEXT §5), vigente desde a F0
- Marca: -

## D-010: Negativas de disponibilidade persistidas

- Decisão: Negativas de disponibilidade persistidas
- Motivo: Mede demanda não atendida
- Alternativa descartada: Medir só o alugado
- Fase: semente (CONTEXT §5), vigente desde a F0
- Marca: -

## D-011: Almoxarifado é o núcleo e vai a produção antes da locação

- Decisão: **Almoxarifado é o núcleo e vai a produção antes da locação**
- Motivo: É o foco do sistema e entrega valor sozinho; locação depende de estoque confiável
- Alternativa descartada: Construir locação e estoque juntos
- Fase: semente (CONTEXT §5), vigente desde a F0
- Marca: -

## D-012: Estoque como livro de movimentos append-only com projeções

- Decisão: Estoque como livro de movimentos append-only com projeções
- Motivo: Auditoria, histórico por peça e insights saem de graça
- Alternativa descartada: Editar saldo/status direto
- Fase: semente (CONTEXT §5), vigente desde a F0
- Marca: -

## D-013: Condição e status como eixos independentes

- Decisão: Condição e status como eixos independentes
- Motivo: "Seminova" e "em higienização" são perguntas diferentes
- Alternativa descartada: Enum único misturando os dois
- Fase: semente (CONTEXT §5), vigente desde a F0
- Marca: -

## D-014: Condição muda por avaliação humana (exceto `NOVA`→`SEMINOVA`)

- Decisão: Condição muda por avaliação humana (exceto `NOVA`→`SEMINOVA`)
- Motivo: Desgaste real não é função do número de usos; o sistema só sugere
- Alternativa descartada: Rebaixar automaticamente por contagem
- Fase: semente (CONTEXT §5), vigente desde a F0
- Marca: -

## D-015: Postgres/Redis/MinIO próprios por padrão

- Decisão: Postgres/Redis/MinIO próprios por padrão
- Motivo: Materializa a separação e a portabilidade
- Alternativa descartada: Reaproveitar instâncias do ambiente
- Fase: semente (CONTEXT §5), vigente desde a F0
- Marca: -

## D-016: Interface copia o conceito visual e os padrões de projeto do Fotuni, em paleta monocromática e sem marca

- Decisão: Interface copia o conceito visual e os padrões de projeto do Fotuni, em paleta monocromática e sem marca
- Motivo: Padrão já validado em uso real e por críticas de design; a separação do §0 fica preservada porque nada é importado nem identifica o Fotuni
- Alternativa descartada: Design system novo do zero / copiar também as cores
- Fase: semente (CONTEXT §5), vigente desde a F0
- Marca: -

## D-017: Monorepo pnpm sem orquestrador; `@becas/shared` compilado em CJS para a API e lido como fonte pelo tooling via condição `@becas/source`; `@becas/ui` só fonte

- Decisão: Monorepo pnpm sem orquestrador; `@becas/shared` compilado em CJS para a API e lido como fonte pelo tooling via condição `@becas/source`; `@becas/ui` só fonte
- Motivo: Menos peças para um dev solo; a API roda em CJS (Nest) e o restante lê a fonte sem etapa de build
- Alternativa descartada: Turborepo ou Nx; publicar o shared só como ESM
- Fase: F0
- Marca: -

## D-018: Versões fixadas abaixo das `latest`: Nest 11.2.14, Vite 7.3.8, TypeScript 5.9.3, Prisma 7.10.1 (com `@prisma/adapter-pg` 7.10.1, `pg` 8.23.1 e `@types/pg` 8.23.1), Vitest 4.1.12, React Router 7.18.8, React 19.3.1, Tailwind 4.3.5

- Decisão: Versões fixadas abaixo das `latest`: Nest 11.2.14, Vite 7.3.8, TypeScript 5.9.3, Prisma 7.10.1 (com `@prisma/adapter-pg` 7.10.1, `pg` 8.23.1 e `@types/pg` 8.23.1), Vitest 4.1.12, React Router 7.18.8, React 19.3.1, Tailwind 4.3.5
- Motivo: Evitar majors recém-lançadas (Nest 12, Vite 8, TypeScript 7, Prisma 8) na fundação; subir majors vai para EVOLUCOES
- Alternativa descartada: Usar `latest` em tudo
- Fase: F0
- Marca: [REVISAR]

## D-019: Prisma 7 com gerador `prisma-client` (saída em `src/generated`, CJS) e driver adapter `pg`. Funcionou sem o plano B: não foi preciso recuar para o Prisma 6.19.3

- Decisão: Prisma 7 com gerador `prisma-client` (saída em `src/generated`, CJS) e driver adapter `pg`. Funcionou sem o plano B: não foi preciso recuar para o Prisma 6.19.3
- Motivo: O gerador novo é o caminho suportado do Prisma 7; a combinação com Nest 11 em CJS e Vitest rodou nos testes de integração
- Alternativa descartada: Prisma 6.19.3 com `prisma-client-js` (plano B, não usado)
- Fase: F0
- Marca: [REVISAR]

## D-020: Banco em snake_case via `@map`, ids UUID v7, datas em `timestamptz(3)`

- Decisão: Banco em snake_case via `@map`, ids UUID v7, datas em `timestamptz(3)`
- Motivo: Convenção de SQL legível, ids ordenáveis no tempo e datas sem ambiguidade de fuso
- Alternativa descartada: Nomes camelCase no banco, UUID v4, `timestamp` sem fuso
- Fase: F0
- Marca: [REVISAR]

## D-021: Auth da equipe: JWT de 15 min em memória + refresh opaco rotativo em cookie httpOnly Strict, com hash no banco, revogação de família no reuso e janela de 10 s

- Decisão: Auth da equipe: JWT de 15 min em memória + refresh opaco rotativo em cookie httpOnly Strict, com hash no banco, revogação de família no reuso e janela de 10 s
- Motivo: Reduz o dano de vazamento do token de acesso, detecta roubo de refresh e tolera a corrida entre abas
- Alternativa descartada: Sessão de servidor em Redis; JWT longo em localStorage
- Fase: F0
- Marca: [REVISAR]

## D-022: Senha com argon2id (`@node-rs/argon2`, m=19456, t=2, p=1), mínimo de 10 caracteres

- Decisão: Senha com argon2id (`@node-rs/argon2`, m=19456, t=2, p=1), mínimo de 10 caracteres
- Motivo: Parâmetros mínimos recomendados pela OWASP; binário pré-compilado, sem toolchain nativa
- Alternativa descartada: bcrypt; parâmetros mais pesados
- Fase: F0
- Marca: [REVISAR]

## D-023: Negar por padrão; guard confere usuário ativo e papel no banco a cada requisição; papel não viaja no token

- Decisão: Negar por padrão; guard confere usuário ativo e papel no banco a cada requisição; papel não viaja no token
- Motivo: Desativação e mudança de papel valem na hora, sem esperar o token expirar
- Alternativa descartada: Papel dentro do JWT
- Fase: F0
- Marca: [REVISAR]

## D-024: Contrato HTTP: prefixo `/api`, recursos em pt-BR, lista `{data, meta}`, erro `{statusCode, code, message, details?}`; admin e API na mesma origem (proxy do Vite em dev, Caddy em produção), sem CORS

- Decisão: Contrato HTTP: prefixo `/api`, recursos em pt-BR, lista `{data, meta}`, erro `{statusCode, code, message, details?}`; admin e API na mesma origem (proxy do Vite em dev, Caddy em produção), sem CORS
- Motivo: Um formato só para o cliente tratar; mesma origem elimina CORS e simplifica o cookie Strict
- Alternativa descartada: Recursos em inglês; CORS com origem liberada
- Fase: F0
- Marca: [REVISAR]

## D-025: ADMIN inicial por seed idempotente lido do `.env`; sem recuperação de senha por e-mail até a F8, ADMIN redefine

- Decisão: ADMIN inicial por seed idempotente lido do `.env`; sem recuperação de senha por e-mail até a F8, ADMIN redefine
- Motivo: Nenhum fluxo de e-mail existe antes da F8; o seed garante o primeiro acesso
- Alternativa descartada: Tela de cadastro inicial; recuperação por e-mail já na F0
- Fase: F0
- Marca: [REVISAR]

## D-026: Paleta monocromática com contraste conferido por teste

- Decisão: Paleta monocromática: neutros e primária em cinza puro (chroma 0), cor só nos semânticos destructive, success, warning e info. Contraste real (pior caso por par, claro / escuro): foreground sobre 8 superfícies 13.64 / 12.14; muted-foreground 5.37 / 5.91; primary-foreground sobre primary 16.58 / 14.73 e sobre o hover 11.16 / 9.97; secondary-foreground 12.06 / 12.61; destructive texto 4.83 / 6.10; success 4.96 / 7.02; warning 4.63 / 7.22; info 4.89 / 6.86; semântico sobre fundo suave de 12% 4.98 / 5.91; destructive sobre 20% 4.53 / 5.00; foreground sobre semântico sólido 5.88 / 8.13; borda de input 3.34 / 3.43; anel de foco 3.24 / 4.26; chart-1 a chart-5 3.10 / 3.12; tooltip 17.34 / 17.02. Margens apertadas: destructive 20% no claro (4.53), warning texto no claro (4.63) e chart-5 (3.10)
- Motivo: Identidade sem marca, legível nos dois temas; a tabela vem do teste `contraste.test.ts` e qualquer ajuste de token precisa passar nele
- Alternativa descartada: Copiar as cores do sistema de referência; paleta com cor de marca
- Fase: F0
- Marca: -

## D-027: Movimento sem `tw-animate-css` nem `shadcn/tailwind.css`: variantes `data-*` e três pares de keyframes no tema

- Decisão: Movimento sem `tw-animate-css` nem `shadcn/tailwind.css`: variantes `data-*` e três pares de keyframes no tema
- Motivo: Menos dependência e movimento contido, coberto por regra do teste do design system
- Alternativa descartada: Manter `tw-animate-css`
- Fase: F0
- Marca: -

## D-028: Fronteira `packages/ui` x `apps/admin`; componente de padrão entra na fase do primeiro consumidor (StatCard F3, DetailTabs F1/F2, CSV F3, kanban F6/F7)

- Decisão: Fronteira `packages/ui` x `apps/admin`; componente de padrão entra na fase do primeiro consumidor (StatCard F3, DetailTabs F1/F2, CSV F3, kanban F6/F7)
- Motivo: Evita componente sem uso real e API especulativa
- Alternativa descartada: Portar toda a biblioteca de componentes de uma vez
- Fase: F0
- Marca: -

## D-029: Itens de menu de fases futuras não aparecem; mapa de IA em `docs/arquitetura-informacao.md`

- Decisão: Itens de menu de fases futuras não aparecem; mapa de IA em `docs/arquitetura-informacao.md`
- Motivo: Menu só mostra o que existe; o mapa guarda o desenho do todo
- Alternativa descartada: Menu completo com itens desabilitados
- Fase: F0
- Marca: -

## D-030: Tela de usuários na F0, como primeiro consumidor real de DataList, RowActions, Field e Dialog e para os papéis existirem

- Decisão: Tela de usuários na F0, como primeiro consumidor real de DataList, RowActions, Field e Dialog e para os papéis existirem
- Motivo: Valida os componentes e o contrato da API com uso real; item separável se o escopo apertar
- Alternativa descartada: Deixar usuários para a F1
- Fase: F0
- Marca: [REVISAR]

## D-031: Cliente HTTP próprio sobre `fetch` com respostas validadas por Zod; sessão em store Zustand

- Decisão: Cliente HTTP próprio sobre `fetch` com respostas validadas por Zod; sessão em store Zustand
- Motivo: Poucas dependências e validação do contrato na borda
- Alternativa descartada: Axios; sessão em Context
- Fase: F0
- Marca: -

## D-032: `useListQuery` guarda busca, ordenação, página e filtros na URL

- Decisão: `useListQuery` guarda busca, ordenação, página e filtros na URL
- Motivo: Links compartilháveis e voltar do navegador restauram a lista
- Alternativa descartada: Estado local do componente
- Fase: F0
- Marca: -

## D-033: Dev em 127.0.0.1 nas portas 4710 a 4715 (API 4710, admin 4711, Postgres 4712, Redis 4713, MinIO 4714, console do MinIO 4715), projeto Compose `becas`; MinIO pela imagem `pgsty/minio`

- Decisão: Dev em 127.0.0.1 nas portas 4710 a 4715 (API 4710, admin 4711, Postgres 4712, Redis 4713, MinIO 4714, console do MinIO 4715), projeto Compose `becas`; MinIO pela imagem `pgsty/minio`
- Motivo: Faixa própria evita colisão com outros projetos na mesma máquina; escuta só no loopback
- Alternativa descartada: Portas padrão dos serviços; imagem oficial do MinIO
- Fase: F0
- Marca: [REVISAR]

## D-034: Nome do sistema em `VITE_APP_NOME` (padrão "Gestão de Becas"), marca só tipográfica (pergunta 9 do CONTEXT §6)

- Decisão: Nome do sistema em `VITE_APP_NOME` (padrão "Gestão de Becas"), marca só tipográfica (pergunta 9 do CONTEXT §6)
- Motivo: O nome ainda está em aberto; trocar é só uma variável
- Alternativa descartada: Nome fixo no código; logotipo
- Fase: F0
- Marca: [REVISAR]

## D-035: Testes de integração da API em Postgres real (`becas_test`); `pnpm -r test` exige a infra de dev

- Decisão: Testes de integração da API em Postgres real (`becas_test`); `pnpm -r test` exige a infra de dev
- Motivo: Testa constraints, transações e concorrência de verdade
- Alternativa descartada: Banco em memória ou mocks do Prisma
- Fase: F0
- Marca: -

## D-036: Toasts sem `richColors`; hover do botão primário mistura com `--background`

- Decisão: Toasts sem `richColors`; hover do botão primário mistura com `--background`
- Motivo: Mantém o monocromático também nos avisos e o hover legível nos dois temas
- Alternativa descartada: `richColors` do sonner
- Fase: F0
- Marca: -

## D-037: Fronteira com sistemas externos verificada por teste em `tools/verificacoes`; ESLint com `noInlineConfig` e `--max-warnings 0`

- Decisão: Fronteira com sistemas externos verificada por teste em `tools/verificacoes`; ESLint com `noInlineConfig` e `--max-warnings 0`
- Motivo: Regras do projeto não podem ser silenciadas por comentário
- Alternativa descartada: Confiar em revisão manual
- Fase: F0
- Marca: -

## D-038: Access token continua válido até 15 min após logout, troca ou redefinição de senha; só a desativação é imediata (o guard lê `ativo` do banco)

- Decisão: Access token continua válido até 15 min após logout, troca ou redefinição de senha; só a desativação é imediata (o guard lê `ativo` do banco)
- Motivo: Aceita a janela curta para manter o token sem estado; o refresh é revogado na hora e não renova
- Alternativa descartada: `credenciaisAlteradasEm` comparado ao `iat` do token (vai para EVOLUCOES, F0-REV-09)
- Fase: F0
- Marca: [REVISAR]

## D-039: Exceção à regra de que P2 e P3 da crítica de UI vão para EVOLUCOES: achados de acessibilidade e navegação baratos de corrigir foram corrigidos na própria F0 (F0-UI-01 a F0-UI-04, F0-USUARIOS-11, F0-SHELL-02, F0-LOGIN-04, mais F0-USUARIOS-09 junto da revisão de código)

- Decisão: Exceção à regra de que P2 e P3 da crítica de UI vão para EVOLUCOES: achados de acessibilidade e navegação baratos de corrigir foram corrigidos na própria F0 (F0-UI-01 a F0-UI-04, F0-USUARIOS-11, F0-SHELL-02, F0-LOGIN-04, mais F0-USUARIOS-09 junto da revisão de código)
- Motivo: Corrigir perto do código que acabou de ser escrito custa menos que reabrir depois; o restante segue para EVOLUCOES
- Alternativa descartada: Mandar todos os P2 e P3 para EVOLUCOES
- Fase: F0
- Marca: -

## D-040: Papéis do catálogo: todos leem; `ADMIN` escreve grades, tipos de peça e kits; `ADMIN` e `ALMOXARIFE` escrevem modelos e variantes; `ATENDENTE` só lê. Substitui o "editar:…

- Decisão: Papéis do catálogo: todos leem; `ADMIN` escreve grades, tipos de peça e kits; `ADMIN` e `ALMOXARIFE` escrevem modelos e variantes; `ATENDENTE` só lê. Substitui o "editar: A" do mapa de IA da F0
- Motivo: Estrutura (grades, tipos, kits) muda o que o sistema entende por peça e merece um dono só; quem recebe peça nova precisa cadastrar modelo e cor
- Alternativa descartada: Só `ADMIN` escreve tudo
- Fase: F1
- Marca: [REVISAR]

## D-041: `Condicao` com os cinco níveis do CONTEXT §2.3, declarada da melhor para a pior no shared e no Postgres; `INSERVIVEL` nunca é condição mínima; padrão do tipo `USADA`…

- Decisão: `Condicao` com os cinco níveis do CONTEXT §2.3, declarada da melhor para a pior no shared e no Postgres; `INSERVIVEL` nunca é condição mínima; padrão do tipo `USADA` (perguntas 2 e 5 do CONTEXT §6)
- Motivo: O enum do Postgres compara pela ordem de declaração, então "condição <= mínima" funciona em SQL na F2 e na F3
- Alternativa descartada: Tabela de condições editável pelo usuário
- Fase: F1
- Marca: [REVISAR]

## D-042: Toda variante tem tamanho: `TipoPeca.gradeId` é obrigatório; peça sem tamanho usa a grade "Tamanho único"

- Decisão: Toda variante tem tamanho: `TipoPeca.gradeId` é obrigatório; peça sem tamanho usa a grade "Tamanho único"
- Motivo: Mantém a unicidade da variante, pois NULL não colide em índice único
- Alternativa descartada: `gradeId` e `tamanhoId` nulos
- Fase: F1
- Marca: [REVISAR]

## D-043: Unicidade de texto por coluna de chave normalizada (`chaveTexto`: sem acento, minúscula, espaços colapsados), modelada no Prisma

- Decisão: Unicidade de texto por coluna de chave normalizada (`chaveTexto`: sem acento, minúscula, espaços colapsados), modelada no Prisma
- Motivo: "Azul royal", "azul  Royal" e "AZUL ROYAL" são o mesmo registro, com o Prisma enxergando a restrição
- Alternativa descartada: Índice de expressão ou `citext` em SQL manual
- Fase: F1
- Marca: [REVISAR]

## D-044: Cor da variante é texto livre normalizado, com sugestão das cores já usadas; sem cadastro de cores

- Decisão: Cor da variante é texto livre normalizado, com sugestão das cores já usadas; sem cadastro de cores
- Motivo: Segue o CONTEXT §4.3 (`cor` é campo) e evita uma tela a mais sem ganho agora
- Alternativa descartada: Tabela de cores com nome padronizado (vai para EVOLUCOES)
- Fase: F1
- Marca: [REVISAR]

## D-045: Catálogo sem exclusão física; `ativo` sem cascata; "ativo efetivo" considera os ancestrais; tipo ou modelo usado em kit ativo não pode ser desativado

- Decisão: Catálogo sem exclusão física; `ativo` sem cascata; "ativo efetivo" considera os ancestrais; tipo ou modelo usado em kit ativo não pode ser desativado
- Motivo: Desativar o tipo esconde modelos e variantes dos seletores e reativar restaura tudo como estava; o bloqueio impede kit ativo com peça desativada
- Alternativa descartada: Cascata de desativação
- Fase: F1
- Marca: [REVISAR]

## D-046: Grade e Kit são agregados: tamanhos e itens são salvos com o pai; tamanho com variante não é removido; itens do kit são substituídos e o `id` do item não é referência estável

- Decisão: Grade e Kit são agregados: tamanhos e itens são salvos com o pai; tamanho com variante não é removido; itens do kit são substituídos e o `id` do item não é referência estável
- Motivo: Uma gravação só mantém o agregado consistente e simplifica o editor
- Alternativa descartada: Endpoints por tamanho e por item
- Fase: F1
- Marca: [REVISAR]

## D-047: Regras do item de kit: tipo obrigatório, modelo opcional do mesmo tipo, sem par repetido, sem genérico junto de específico do mesmo tipo, pelo menos um obrigatório;…

- Decisão: Regras do item de kit: tipo obrigatório, modelo opcional do mesmo tipo, sem par repetido, sem genérico junto de específico do mesmo tipo, pelo menos um obrigatório; condição mínima do item só igual ou mais exigente que a do tipo e a efetiva é a mais exigente; `regraCor` `FIXA` sem campo de cor, como no CONTEXT (rever na F3 se o cálculo de montáveis precisar de `corFixa`)
- Motivo: Conjuntos de peças disjuntos são pré-requisito do cálculo de montáveis da F3; endurecer o tipo depois não invalida kits
- Alternativa descartada: Permitir itens sobrepostos e resolver no cálculo
- Fase: F1
- Marca: [REVISAR]

## D-048: Diferenças em relação ao CONTEXT §4.3: adiados `Modelo.fotos` (F2), `Variante.estoqueMinimo` (F3) e `Kit.precoBase` (F6); acrescentados `ativo`, colunas de chave,…

- Decisão: Diferenças em relação ao CONTEXT §4.3: adiados `Modelo.fotos` (F2), `Variante.estoqueMinimo` (F3) e `Kit.precoBase` (F6); acrescentados `ativo`, colunas de chave, `Kit.descricao`, `KitItem.id` e `KitItem.ordem`
- Motivo: Cada campo adiado depende de módulo de fase posterior; os acrescentados sustentam unicidade, desativação e ordem dos itens
- Alternativa descartada: Criar os campos adiados já agora, sem uso
- Fase: F1
- Marca: [REVISAR]

## D-049: Limiares de reavaliação: até 5 inteiros estritamente crescentes, só em tipo `UNITARIO`, padrão sugerido 10 e 25, garantidos por função SQL em CHECK; buffers padrão 1 e 2…

- Decisão: Limiares de reavaliação: até 5 inteiros estritamente crescentes, só em tipo `UNITARIO`, padrão sugerido 10 e 25, garantidos por função SQL em CHECK; buffers padrão 1 e 2 dias (ponto 8 do INSTRUCTIONS §5)
- Motivo: Tipo por quantidade não tem contador de usos por peça; o CHECK é a rede de segurança além do Zod
- Alternativa descartada: Validar só na aplicação
- Fase: F1
- Marca: [REVISAR]

## D-050: Medidas do tamanho em centímetros inteiros, opcionais, sem campo dizendo qual medida do corpo é

- Decisão: Medidas do tamanho em centímetros inteiros, opcionais, sem campo dizendo qual medida do corpo é
- Motivo: A grade já diz a referência (altura ou cabeça) pelo nome; menos campos no cadastro
- Alternativa descartada: Campo "medida de referência" por grade (vai para EVOLUCOES)
- Fase: F1
- Marca: [REVISAR]

## D-051: Contrato do catálogo: `/api/catalogo/*`, só GET, POST e PATCH; referência inválida no corpo é 400 com `details`, conflito de estado é 409 (com `details` quando há campo);…

- Decisão: Contrato do catálogo: `/api/catalogo/*`, só GET, POST e PATCH; referência inválida no corpo é 400 com `details`, conflito de estado é 409 (com `details` quando há campo); geração de variantes em lote idempotente; nenhum código de erro novo
- Motivo: Mantém o cliente HTTP simples e o formulário capaz de apontar o campo responsável
- Alternativa descartada: Rotas DELETE e PUT
- Fase: F1
- Marca: [REVISAR]

## D-052: Invariantes entre tabelas (tamanho da grade do tipo, modelo do tipo no item de kit) ficam no service, em transação serializável; no banco só CHECK e unicidade; sem trigger

- Decisão: Invariantes entre tabelas (tamanho da grade do tipo, modelo do tipo no item de kit) ficam no service, em transação serializável; no banco só CHECK e unicidade; sem trigger
- Motivo: Triggers escondem regra de negócio e dificultam teste; a corrida é coberta pela transação serializável
- Alternativa descartada: Triggers em SQL manual (vai para EVOLUCOES)
- Fase: F1
- Marca: [REVISAR]

## D-053: Contagem de campos para "modal ou wizard": campos distintos da entidade, linha repetida conta uma vez. O editor de kit é página própria com formulário único e prévia ao…

- Decisão: Contagem de campos para "modal ou wizard": campos distintos da entidade, linha repetida conta uma vez. O editor de kit é página própria com formulário único e prévia ao vivo, não wizard
- Motivo: Pela contagem todos os cadastros da F1 têm menos de 10 campos; a prévia ao lado do formulário atende melhor que passos
- Alternativa descartada: Wizard para o kit
- Fase: F1
- Marca: -

## D-054: Componentes da F1: `Checkbox`, `Textarea`, `NumberField`, `TextareaField`, `CheckboxField`, `DetailPage`, `DetailHeader`. `DetailTabs`, `Tabs`, `Switch`, `Popover` e…

- Decisão: Componentes da F1: `Checkbox`, `Textarea`, `NumberField`, `TextareaField`, `CheckboxField`, `DetailPage`, `DetailHeader`. `DetailTabs`, `Tabs`, `Switch`, `Popover` e combobox ficam para o primeiro consumidor (ficha da unidade, F2). Ajusta a D-028
- Motivo: Nenhuma tela da F1 tem duas seções com conteúdo real; componente sem consumidor é peso morto
- Alternativa descartada: Trazer as abas já, em uma página de detalhe do modelo
- Fase: F1
- Marca: -

## D-055: Seed do catálogo é de exemplo, ligado por `SEED_CATALOGO_EXEMPLO`, cria o que falta e nunca altera registro existente (ponto 2 do INSTRUCTIONS §5)

- Decisão: Seed do catálogo é de exemplo, ligado por `SEED_CATALOGO_EXEMPLO`, cria o que falta e nunca altera registro existente (ponto 2 do INSTRUCTIONS §5)
- Motivo: Edição do usuário sobrevive a um novo seed; em produção dá para cadastrar o acervo real do zero
- Alternativa descartada: Seed que sobrescreve ou completa registros
- Fase: F1
- Marca: [REVISAR]

## D-056: Achados da F0 resolvidos na F1 por caírem no mesmo código: F0-UI-05, F0-UI-06, F0-USUARIOS-03, F0-USUARIOS-05, F0-INICIO-02, F0-SHELL-04 e F0-INICIO-01 em parte

- Decisão: Achados da F0 resolvidos na F1 por caírem no mesmo código: F0-UI-05, F0-UI-06, F0-USUARIOS-03, F0-USUARIOS-05, F0-INICIO-02, F0-SHELL-04 e F0-INICIO-01 em parte
- Motivo: Corrigir junto do código que a fase já tocava custa menos que reabrir depois
- Alternativa descartada: Deixar todos em EVOLUCOES
- Fase: F1
- Marca: -

## D-057: `rastreio` pode mudar livremente na F1 (não há estoque); a F2 deve bloquear a troca quando houver unidade ou saldo

- Decisão: `rastreio` pode mudar livremente na F1 (não há estoque); a F2 deve bloquear a troca quando houver unidade ou saldo
- Motivo: Sem unidade nem saldo não há o que migrar; o bloqueio só faz sentido quando houver estoque
- Alternativa descartada: Bloquear desde já
- Fase: F1
- Marca: [REVISAR]

## D-058: Na F1, como na D-039, P1 e P2 de acessibilidade, foco e layout no celular foram corrigidos na própria fase (F1-UI-01, F1-UI-03, F1-SHELL-05, F1-SHELL-06, F1-GRADES-01 a 03, F1-KITS-01 a 04, F1-VARIANTES-01 a 04), junto dos achados baratos da revisão de código (F1-REV-01 a 06, 08, 09 e 11); F1-SHELL-01, F1-REV-07 e F1-REV-10 foram para EVOLUCOES

- Decisão: Na F1, como na D-039, P1 e P2 de acessibilidade, foco e layout no celular foram corrigidos na própria fase, junto dos achados baratos da revisão de código; F1-SHELL-01 (menu recolhido para o ADMIN) ficou para decisão futura porque contraria a regra do plano §6.2
- Motivo: Corrigir perto do código recém-escrito custa menos; a regra do menu é escolha de produto e não defeito
- Alternativa descartada: Mandar todos os P2 e P3 para EVOLUCOES
- Fase: F1
- Marca: -

## D-059: Falha de serialização do Postgres que chega pelo adapter do pg (Prisma 7) como `DriverAdapterError` (`TransactionWriteConflict`, SQLSTATE 40001) é tratada como conflito (409), igual ao P2034

- Decisão: `transacionarSerializavel` reconhece pela estrutura do erro tanto o P2034 quanto o `DriverAdapterError` com 40001 e devolve 409 "Tente de novo"
- Motivo: Com `@prisma/adapter-pg` a corrida não vinha como P2034 e virava 500; achado pelo teste de serviço do F1-REV-11
- Alternativa descartada: Repetir a transação automaticamente (adia para quando houver fluxo com volume que justifique)
- Fase: F1
- Marca: -

## D-060: Papéis do almoxarifado: os três leem estoque; `ADMIN` e `ALMOXARIFE` leem entradas e operam; só `ADMIN` baixa; `ATENDENTE` não vê custo

- Decisão: `PERMISSOES_ALMOXARIFADO` no shared: `lerEstoque` (unidades, saldos, locais, linha do tempo) para `ADMIN`, `ALMOXARIFE` e `ATENDENTE`; `lerEntradas` (lotes, fornecedores, custo, lista geral de movimentos) e `operar` (entradas, movimentos, locais, fornecedores, fotos) para `ADMIN` e `ALMOXARIFE`; `baixar` só para `ADMIN`. O `ATENDENTE` também não vê o lote nos movimentos de unidade e saldo
- Motivo: Baixa tira peça do acervo sem volta, então fica com quem responde pelo patrimônio; custo é dado de gestão
- Alternativa descartada: `ALMOXARIFE` também baixa
- Fase: F2
- Marca: [REVISAR]

## D-061: Livro de movimentos uniforme: todo movimento leva `qtd` peças de (condição, status, local) de origem para destino

- Decisão: `condicaoPara` e `statusPara` sempre preenchidos; `seq` dá a ordem; `operacaoId` agrupa a chamada; fotos em tabela própria. As projeções (unidade, saldo, saldo fora) se reconstroem só com o livro
- Motivo: Um formato único permite conferir as projeções contra o livro e auditar qualquer peça
- Alternativa descartada: Um tipo de registro por operação, com campos opcionais
- Fase: F2
- Marca: [REVISAR]

## D-062: Tabela de transições (constante no shared) é a fonte única, com acréscimos nomeados ao diagrama do CONTEXT §2.4

- Decisão: Acréscimos: saída direta de `DISPONIVEL` para `EM_USO`; retorno direto de `EM_USO` para `DISPONIVEL`; retorno de `SEPARADA` para `DISPONIVEL` (desistir da separação, sem contar uso); envio a higienização e a manutenção a partir de `DISPONIVEL`; extravio a partir de `HIGIENIZACAO` e `MANUTENCAO`; baixa de `EXTRAVIADA` só com motivo `EXTRAVIO`. `EXTRAVIO` vale para o que está fora; sumiço na prateleira é ajuste de inventário (F3)
- Motivo: O diagrama original não cobria os caminhos do dia a dia do almoxarifado; uma só tabela evita regra duplicada entre API e admin
- Alternativa descartada: Manter só o diagrama do CONTEXT e passar sempre por estados intermediários
- Fase: F2
- Marca: [REVISAR]

## D-063: Peças por quantidade fora do almoxarifado ficam em `SaldoFora` (variante x condição x status)

- Decisão: Tabela que o CONTEXT §4.3 não previa. Sem `SEPARADA` em quantidade. `EXTRAVIADA` e `BAIXADA` em quantidade não têm projeção: a peça sai do acervo
- Motivo: O `Saldo` tem local na chave primária; peça fora do almoxarifado não tem local (D-064)
- Alternativa descartada: Status na chave do `Saldo` com local nulo (quebra a chave primária)
- Fase: F2
- Marca: [REVISAR]

## D-064: Local só em `DISPONIVEL` e `SEPARADA`; nos demais status `localId` é nulo e o status diz onde a peça está

- Decisão: Retornos pedem o local de destino (leitura de RA-04)
- Motivo: Peça em uso, na higienização ou na manutenção não está numa prateleira; guardar o último local induziria a erro
- Alternativa descartada: Manter o último local em todos os status
- Fase: F2
- Marca: [REVISAR]

## D-065: Concorrência do `movimentar()`: `SERIALIZABLE`, `FOR UPDATE` em ordem fixa, nova tentativa automática e CHECK `qtd >= 0`

- Decisão: Operações repetem até 4 vezes no total em conflito de serialização ou deadlock; entradas de lote repetem uma vez (2 no total, tempo limite de 30 s). Tempo esgotado e conflito final viram 409 "Tente de novo". Nas entradas, a repetição relê o lote inteiro, então cada item leva `rastreioEsperado` (D-083) e a transação confere o rastreio atual do tipo
- Motivo: Garante que o estoque nunca fique negativo nem divergente do livro sem exigir que o usuário repita a operação; a nova tentativa não pode gravar com rastreio trocado no meio
- Alternativa descartada: `READ COMMITTED` com travas
- Fase: F2
- Marca: [REVISAR]

## D-066: Código da unidade: `B` + 6 dígitos da sequência + dígito de Luhn; QR e Code 128 levam o código puro

- Decisão: O legado aceita o código da própria peça fora do formato reservado; as etiquetas não levam URL
- Motivo: O dígito de verificação pega erro de digitação e de leitura; código puro funciona com qualquer leitor
- Alternativa descartada: QR com URL do sistema
- Fase: F2
- Marca: [REVISAR]

## D-067: Reavaliação (completa a D-049): pendente quando um limiar foi cruzado desde a última avaliação

- Decisão: `MUDANCA_CONDICAO` para a mesma condição registra "condição mantida" e tira da fila; só unidades entram; `usos` conta retornos a partir de `EM_USO`
- Motivo: Sem o registro de "mantida" a peça voltaria à fila para sempre
- Alternativa descartada: Fila por contagem absoluta de usos
- Fase: F2
- Marca: [REVISAR]

## D-068: Locais: árvore livre com tipo descritivo, até 5 níveis, sem exclusão

- Decisão: `ativo` sem cascata e com ativo efetivo; nome único entre irmãos (raízes conferidas no service); não desativa com estoque no ramo
- Motivo: Cada sala organiza o acervo de um jeito; histórico exige que o local nunca suma
- Alternativa descartada: Níveis fixos (sala, estante, prateleira)
- Fase: F2
- Marca: [REVISAR]

## D-069: Lotes `COMPRA` e `LEGADO`, imutáveis; custo e data herdados pelas unidades

- Decisão: Custo pode ser nulo; legado exige condição avaliada e entra com `usos = 0`; a API aceita correção de baixa por item com `corrigeBaixaId` (regras na D-084); sem estorno de lote. A tela dessa correção foi adiada (F2-FICHA-02, no EVOLUCOES)
- Motivo: Lote imutável mantém a trilha de custo; erro se corrige por movimento, nunca editando o passado
- Alternativa descartada: Lote editável até o primeiro movimento
- Fase: F2
- Marca: [REVISAR]

## D-070: CSV: colunas e apelidos do plano §4.9; não cria catálogo nem local

- Decisão: Prévia e confirmação com a mesma validação; tudo ou nada; idempotência pelo hash do texto normalizado do arquivo (409 se já importado); até 2000 linhas e 1 MB; `csv-parse`; erros devolvidos por linha e coluna (`linhas.<n>.<coluna>`)
- Motivo: Importação parcial deixaria o estoque difícil de conferir; o hash evita lote duplicado por duplo envio
- Alternativa descartada: Criar tipo, variante e local que faltarem durante a importação
- Fase: F2
- Marca: [REVISAR]

## D-071: Fotos: envio pela API (corpo bruto, 2 MB, tipo conferido pelos bytes), redução no navegador, até 3 por movimento

- Decisão: `@aws-sdk/client-s3` contra o MinIO; leitura por URL assinada pela própria API (15 min) em vez de URL pré-assinada do S3
- Motivo: A API controla permissão, tipo e validade; o MinIO não precisa ficar exposto ao navegador
- Alternativa descartada: Envio direto do navegador ao S3 com URL pré-assinada
- Fase: F2
- Marca: [REVISAR]

## D-072: Etiquetas geradas no navegador com `bwip-js` (QR e Code 128 em SVG) e impressas pelo navegador

- Decisão: Quatro modelos de folha com medidas a confirmar em impressão de teste; calibração por deslocamento; margem de silêncio de 4 módulos no QR e 10 no Code 128
- Motivo: Sem serviço de PDF no servidor; o navegador já imprime com a escala certa
- Alternativa descartada: PDF gerado na API
- Fase: F2
- Marca: [REVISAR]

## D-073: Leitura: leitor USB como teclado em campo com foco explícito (sem captura global); câmera com `BarcodeDetector` nativo ou ponyfill

- Decisão: O ponyfill usa o wasm servido pelo próprio app; câmera só em contexto seguro; a câmera fecha ao sair da aba ou quando o detector falha
- Motivo: Captura global de teclado briga com os campos da tela; o wasm local evita depender de CDN
- Alternativa descartada: Captura global de teclado
- Fase: F2
- Marca: [REVISAR]

## D-074: Contrato: operação em lote tudo ou nada com `details` por peça (`unidades.N`, `saldos.N`); nenhum código de erro novo

- Decisão: 400 para referência e 409 para estado, vencendo o 400; unidade repetida e campo faltando são 400; `AJUSTE_INVENTARIO` sem rota até a F3; lista de unidades esconde baixadas por padrão
- Motivo: Quem opera por leitura precisa saber qual peça da lista falhou; reaproveitar os códigos existentes mantém o cliente simples
- Alternativa descartada: Aplicar parcialmente e devolver as falhas
- Fase: F2
- Marca: [REVISAR]

## D-075: Diferenças do schema em relação ao CONTEXT §4.3 (lista do plano §4.2)

- Decisão: CHECKs que dependem da ordem do enum `condicao`; `Modelo.fotos` adiado de novo (o módulo de arquivos nasce aqui, mas a foto do modelo fica para quando o portal precisar)
- Motivo: São acréscimos ao modelo, não conflitos; os CHECKs mantêm no banco o que o código garante
- Alternativa descartada: Seguir o §4.3 ao pé da letra
- Fase: F2
- Marca: [REVISAR]

## D-076: Componentes novos no `packages/ui`: `Tabs`, `Switch`, `Popover`, `ComboboxField`, `DetailTabs`, `DetailSection`, `DateField`, `MoneyField`

- Decisão: Cada um com consumidor na fase; campo de data nativo; sem seleção de linhas no `DataList`
- Motivo: Só entra no pacote o que a fase usa
- Alternativa descartada: Calendário próprio e seleção em lote no `DataList` já na F2
- Fase: F2
- Marca: -

## D-077: Entrada por lote e importação como assistentes de 3 passos; demais cadastros da fase em diálogo

- Decisão: O lote passa de 10 campos com os itens, então não cabe em modal (regra da D-053)
- Motivo: Passos curtos reduzem erro e deixam a conferência para o fim
- Alternativa descartada: Formulário único em página
- Fase: F2
- Marca: -

## D-078: Menu: grupo Almoxarifado com 8 itens ("Saldos" acrescentado ao mapa de IA)

- Decisão: A regra de recolher não muda; com ela, os três papéis passam a ver os grupos recolhidos (F2-SHELL-01). Fica junto do F1-SHELL-01 para o usuário decidir
- Motivo: Mudar a regra é escolha de produto e pede decisão do usuário
- Alternativa descartada: Alterar a regra de recolhimento na própria fase
- Fase: F2
- Marca: [REVISAR]

## D-079: Seed de exemplo do almoxarifado ligado por variável, só em base vazia, sempre pelo `movimentar()`

- Decisão: O seed resolve o catálogo antes de gravar, para não deixar estoque pela metade
- Motivo: Dá dados para demonstrar e testar sem abrir uma segunda porta de escrita no estoque
- Alternativa descartada: SQL direto nas tabelas de estoque
- Fase: F2
- Marca: [REVISAR]

## D-080: Achados anteriores resolvidos por caírem no mesmo código: F0-USUARIOS-04 (`isFetching`), F1-SHELL-02 (ordem do Catálogo), F1-SHELL-03 (destino dos resultados da busca)

- Decisão: Corrigidos na F2; o filtro por tamanho de Variante na busca (parte do F1-SHELL-03) foi cortado e está no EVOLUCOES
- Motivo: Corrigir junto do código que a fase já tocava custa menos que reabrir depois
- Alternativa descartada: Deixar todos em EVOLUCOES
- Fase: F2
- Marca: -

## D-081: Único ponto de escrita do estoque garantido por teste estático em `tools/verificacoes`; livro só de acréscimo sem trigger (D-052)

- Decisão: O teste cobre também `ONLY`, `MERGE`, escrita aninhada e SQL cru de texto. A proteção no banco (trigger ou `REVOKE`) está no EVOLUCOES (F2-REV-09)
- Motivo: Garantir pelo código e por teste custa menos que trigger e cobre o mesmo risco por ora
- Alternativa descartada: Trigger no Postgres já na F2
- Fase: F2
- Marca: -

## D-082: Tipo de peça com estoque não troca de rastreio (409), cumprindo a D-057

- Decisão: O tipo expõe `temEstoque` (significado na D-085)
- Motivo: Trocar o rastreio com unidade ou saldo exigiria migrar o estoque
- Alternativa descartada: Permitir a troca com migração automática
- Fase: F2
- Marca: -

## D-083: `rastreioEsperado` obrigatório em cada item de lote e conferido na transação (F2-REV-04)

- Decisão: Cada item da entrada informa o rastreio que o usuário viu; a transação compara com o atual do tipo e devolve 409 se mudou
- Motivo: Entre abrir o assistente e confirmar, o tipo pode trocar de rastreio (antes de ter estoque); sem a conferência a entrada gravaria no formato errado
- Alternativa descartada: Confiar no rastreio lido dentro da transação, sem o cliente declarar o que viu
- Fase: F2
- Marca: -

## D-084: Correção de baixa: item `UNITARIO` com quantidade 1; item `QUANTIDADE` de 1 até a quantidade da baixa; uma correção por baixa (F2-REV-14)

- Decisão: Índice único parcial no banco garante uma correção por baixa (migration 0008). A tela fica para depois (F2-FICHA-02)
- Motivo: Sem o limite, uma baixa poderia ser "corrigida" várias vezes e criar peças além das baixadas
- Alternativa descartada: Conferir só no service, sem índice
- Fase: F2
- Marca: [REVISAR]

## D-085: `temEstoque` do tipo significa "já teve movimento" (rastreio travado), não estoque atual (F2-REV-05)

- Decisão: Uma vez que o tipo teve unidade ou saldo, o rastreio fica travado, mesmo que tudo tenha sido baixado
- Motivo: O histórico no livro depende do rastreio da época; destravar daria leitura incoerente
- Alternativa descartada: `temEstoque` como estoque atual (destrava ao zerar)
- Fase: F2
- Marca: -

## D-086: Fila de reavaliação conta só peças em `DISPONIVEL`, `HIGIENIZACAO` e `MANUTENCAO` (F2-REV-26)

- Decisão: São os status que aceitam `MUDANCA_CONDICAO`; `EM_USO` e `SEPARADA` entram quando voltam; `EXTRAVIADA` e `BAIXADA` nunca
- Motivo: Peça na fila precisa poder ser reavaliada na hora; fila com item que a ação recusa confunde
- Alternativa descartada: Contar todas as unidades não baixadas
- Fase: F2
- Marca: [REVISAR]

## D-087: A verificação de consistência (`estoque:verificar`) repassa cada movimento pela tabela de transições (F2-REV-08)

- Decisão: Se a tabela mudar no futuro, o histórico antigo precisa de regra de versão para não acusar falso erro
- Motivo: Confere que o livro obedece à regra, não só que as somas batem
- Alternativa descartada: Conferir só as somas das projeções
- Fase: F2
- Marca: -

## D-088: Build do admin sempre em `NODE_ENV=production`, por `apps/admin/scripts/build.mjs`, independente do `.env` (F2-REV-30)

- Decisão: O script força o modo de produção antes de chamar o Vite
- Motivo: Com `NODE_ENV=development` no `.env` o build saía com o React de desenvolvimento
- Alternativa descartada: Documentar que o `.env` não deve definir `NODE_ENV`
- Fase: F2
- Marca: -

## D-089: Na F2, como nas D-039 e D-058, P1, P2 e P3 baratos da crítica e da revisão foram corrigidos na própria fase

- Decisão: F2-SHELL-01 (regra do menu, D-078) e F2-FICHA-02 (tela da correção de baixa) foram para EVOLUCOES, junto do que a revisão e a crítica deixaram aberto
- Motivo: Corrigir perto do código recém-escrito custa menos; os dois itens são escolha de produto e corte de escopo
- Alternativa descartada: Mandar todos os P2 e P3 para EVOLUCOES
- Fase: F2
- Marca: -

## D-090: Contagem de inventário: escopo por local (com descendentes) e/ou tipo, congelado na abertura; retrato de unidades `DISPONIVEL` e `SEPARADA` e baldes com saldo; quatro estados

- Decisão: Abre-se por um local (o ramo inteiro), por um tipo de peça, ou pelos dois; sem local vale o almoxarifado inteiro (CHECK `contagem_escopo`). Na abertura os ids do ramo vão para `contagem_local` (local criado ou movido para dentro do ramo depois não entra; o que sai continua no escopo desta contagem), grava-se `seq_abertura` e um item por peça esperada: unidade em `DISPONIVEL` ou `SEPARADA` com local no escopo e balde de `saldo` com `qtd > 0`. Retrato limitado a 5000 unidades e 2000 baldes (409 em `localId`, "divida a contagem por local"). Estados `ABERTA`, `EM_REVISAO`, `APROVADA` e `CANCELADA`; ler, contar, encerrar, reabrir e cancelar (com motivo) por `ADMIN` e `ALMOXARIFE`, aprovar só `ADMIN` (D-095); ação fora do estado é 409 `status`. Encerrar exige todos os baldes do retrato contados ou `naoContadosComoZero: true`; unidade não lida vira zero sem pergunta. Esses zeros ficam marcados em `zerado_no_encerramento` e o reabrir desfaz só eles. Nenhuma rota da contagem, salvo aprovar, chama o motor (teste obrigatório "divergência não altera o estoque antes da aprovação", com as linhas inteiras fotografadas, cega e não cega). Diferenças do modelo em relação ao CONTEXT §4.3 (como a D-075): escopo em colunas mais `contagem_local`, `seq_abertura`, origem do item (`ESPERADO`, `ENCONTRADO`), marca, local contado, situação, e o `texto` e o `caso` gravados na aprovação (D-106). Migrations `0009_estoque`, `0010_estoque_checks` e `0011_contagem_item_texto`
- Motivo: Contar por sala ou por tipo cabe num turno; com o escopo congelado a contagem não muda de tamanho no meio; o limite mantém a abertura numa transação de até 30 s
- Alternativa descartada: Escopo recalculado a cada leitura; contagem sempre do almoxarifado inteiro
- Fase: F3
- Marca: [REVISAR]

## D-091: Movimentos continuam durante a contagem; item mexido depois da sua marca fica fora do ajuste como "mudou durante a contagem"

- Decisão: O almoxarifado não para durante a contagem. Cada item guarda a marca (`seq_contagem`, o `max(movimento.seq)` de quando foi contado, ou o `seq_abertura` se não foi); item tocado por movimento com `seq` maior que a marca fica `ALTERADO`, fora do ajuste, e pede recontagem. A gravação da leitura e do número trava a linha contada (`FOR SHARE` em `unidade` ou `saldo`) antes de ler a marca, porque a ordem do `seq` não é a de confirmação; `classificarItem` é total (nenhuma ação fora da tabela do §2.4 do plano da F3). Balde sem linha em `saldo` não tem o que travar: a gravação usa para ele a marca conservadora (`seq_contagem = seq_abertura`), e qualquer movimento no balde depois da abertura o deixa `ALTERADO` (F3-REV-01; sem advisory lock). Enquanto a contagem está aberta, item ainda não contado fica sem situação e fora do resumo, salvo se já mexeu depois da marca (`ALTERADO`). Unidade esperada e não encontrada que se moveu dentro do escopo depois da abertura fica `ALTERADO` e pede uma nova contagem: reabrir não resolve, porque a peça não lida continua sem leitura (F3-REV-05; nenhuma ação nova)
- Motivo: Bloquear o escopo pararia devoluções e transferências da sala por horas; com a marca, nenhum ajuste se baseia em número velho e a aprovação nunca é barrada por quem movimentou no meio
- Risco residual declarado: um movimento que reservou o `seq` antes da abertura e ainda está em voo quando a contagem grava o número de um balde sem linha em `saldo` tem `seq` menor que a marca conservadora; ao confirmar, a contagem não o vê como alteração. A janela é a de uma transação do motor aberta durante a abertura da contagem (milissegundos no uso normal); a contagem seguinte do balde corrige
- Alternativa descartada: Bloquear movimentos no escopo enquanto a contagem está aberta; travar por `pg_advisory_xact_lock` o balde sem linha (exigiria o motor tomar a mesma trava em todo movimento de saldo)
- Fase: F3
- Marca: [REVISAR]

## D-092: Contagem cega por padrão, garantida no servidor: esconde os números do sistema, não a lista de baldes a contar

- Decisão: `cega` vem ligada na abertura. Enquanto a contagem está `ABERTA` e cega, para todos os papéis, a API não devolve `qtdSistema`, situação, resumo, os denominadores do progresso nem os contadores de encontrados (D-109); `/itens` não traz unidade esperada não lida e, nas unidades, omite `origem` e o local do retrato (D-107); o filtro `situacao` é 400 e o filtro `localId` acha a unidade só pelo local da leitura; a lista de inventários não mostra progresso nem divergências; a leitura responde só que foi registrada; o `relatorio.csv` é 409. A lista de baldes do escopo continua, sem quantidade, porque a contagem por quantidade precisa dela. Em revisão tudo aparece
- Motivo: Quem vê o número do sistema tende a confirmar em vez de contar; esconder só na tela deixaria o número na resposta da API e no CSV
- Alternativa descartada: Esconder só no admin; contagem cega desligada por padrão
- Fase: F3
- Marca: [REVISAR]

## D-093: Classificação das divergências pela tabela do §2.4 do plano da F3; aprovação numa transação com ajuste de inventário e transferências

- Decisão: `classificarItem` (pura, no shared) cobre 15 casos: item alterado (D-091); unidade esperada lida no mesmo local (`OK`) ou em outro (`LOCAL`, vira `TRANSFERENCIA_LOCAL` para o local contado), também quando a unidade lida está `DISPONIVEL` ou `SEPARADA` com local fora do escopo; unidade esperada não lida que continua no escopo é `FALTA` (linha 20: vai a `EXTRAVIADA`); unidade lida que está `EXTRAVIADA` é `SOBRA` (linha 21: volta `DISPONIVEL` no local contado); unidade lida em `EM_USO`, `HIGIENIZACAO` ou `MANUTENCAO` é `PENDENCIA` fora do ajuste e não bloqueia; baixada (409), código inexistente (400) e unidade de outro tipo (409) são recusados na leitura e não viram item; balde pela diferença entre contado e atual (falta ou sobra de saldo na condição e no local do balde); sobra ou transferência para local inativo é `PENDENCIA` que bloqueia a aprovação (409 `itens.N`). A função é total: combinação fora da tabela dá `ALTERADO` ou `PENDENCIA`, nunca ação. A aprovação trava a contagem (`FOR UPDATE`), reclassifica contra o estado atual, monta o ajuste (`montarAjuste`) e chama o motor dentro da mesma transação serializável (4 tentativas, 30 s), com `origemRef = contagem:<id>` em todos os movimentos; grava `operacao_ajuste_id`, `qtd_sistema_final`, `divergencia` e situação de cada item. Falta num local e sobra noutro da mesma variante por quantidade ficam como ajuste. Nenhuma linha nova na tabela de transições; `AJUSTE_INVENTARIO` continua fora da movimentação manual
- Motivo: O motor recusa sobra de unidade já disponível e falta de unidade extraviada; a classificação precisa separar antes, e ler o estado atual na própria transação evita ajuste com número velho
- Alternativa descartada: Rota própria para a peça extraviada que reaparece; parear falta e sobra por quantidade como transferência (EVOLUCOES)
- Fase: F3
- Marca: [REVISAR]

## D-094: Contagens com escopo sobreposto não convivem: abrir uma que cruza outra `ABERTA` ou `EM_REVISAO` é 409

- Decisão: Cruzam quando os ramos têm local em comum e os tipos são compatíveis (tipo nulo cruza com qualquer um); a conferência roda na mesma transação serializável da abertura e a resposta cita o número da outra contagem em `localId`
- Motivo: Duas contagens sobre a mesma peça gerariam dois ajustes para a mesma divergência
- Alternativa descartada: Permitir e resolver na aprovação; restrição de exclusão no banco (a D-052 deixa invariante entre linhas no service)
- Fase: F3
- Marca: -

## D-095: Papéis do estoque: painel para os três (atendente sem custo); contar, encerrar, reabrir e cancelar `ADMIN` e `ALMOXARIFE`; aprovar só `ADMIN`; alertas `ADMIN` e `ALMOXARIFE`

- Decisão: `PERMISSOES_ESTOQUE` no shared: `lerPainel` (A M T), `lerCusto` (A M), `contar` (A M), `aprovarContagem` (A), `lerAlertas` (A M). Para o atendente o custo some no servidor: `GET /painel/valor` é 403, `valorAcervo` e `pecasSemCusto` saem ausentes do resumo, `custo` some das perdas e a coluna de custo e lote não existe no CSV de unidades. Papel conferido antes da validação (403 antes de 400). `DESCRICAO_PAPEL` diz que o administrador aprova e o almoxarife conta inventários
- Motivo: Aprovar gera ajuste no patrimônio sem volta, como a baixa (D-060); quem conta não aprova a própria divergência
- Alternativa descartada: `ALMOXARIFE` também aprova
- Fase: F3
- Marca: [REVISAR]

## D-096: Becas completas montáveis e peça-gargalo como função pura no shared (ponto 6 do INSTRUCTIONS §5)

- Decisão: `calcularMontaveis`: para cada item, `m(i) = Σ_t ⌊A(i,t)/q(i)⌋` (as peças de um kit são do mesmo tamanho); total pelo mínimo dos obrigatórios; gargalo com os empates listados na ordem do kit; sobra parada por item; opcional calculado à parte, nunca no mínimo; por tamanho (que não soma o total); próximo patamar até o segundo menor `m` (sem ele, `T + 1`), com a frase "faltam N peças para +K kits". Só ativo efetivo (D-045) e condição apta pela mínima efetiva do item e do tipo. Cada kit é calculado sozinho: kits diferentes disputam as mesmas peças e a tela diz isso. O dataset fixo do §3.4 do plano é testado no shared e pela API
- Motivo: É o número que o negócio pergunta primeiro; função pura com dataset fixo deixa a conta conferível à mão
- Alternativa descartada: Alocar peças entre kits concorrentes (EVOLUCOES); somar todos os tamanhos antes de dividir pela quantidade
- Fase: F3
- Marca: [REVISAR]

## D-097: Cor no cálculo: `KitItem.corFixa` opcional (revê a D-047); `FIXA` sem cor aceita qualquer cor; `POR_TURMA` calculado por cor de turma

- Decisão: `cor_fixa` e `cor_fixa_chave` só em item `FIXA` (CHECKs `kit_item_cor_fixa` e `kit_item_cor_fixa_chave`); 400 `itens.N.corFixa` em `POR_TURMA` e 409 quando nenhuma variante candidata tem a cor. O resultado vem por cor de turma (cores com peça candidata de algum item `POR_TURMA` obrigatório no acervo), ordenado pelo total do acervo, com a de maior total em destaque; sem item `POR_TURMA`, uma entrada com `cor = null`. O editor de kit avisa quando a cor fixa está vazia
- Motivo: Ignorar a cor superestima kits quando há becas de mais de uma cor; cor obrigatória invalidaria os kits já cadastrados
- Alternativa descartada: Ignorar a cor; `corFixa` obrigatória em `FIXA`
- Fase: F3
- Marca: [REVISAR]

## D-098: Recorte "Acervo apto total" = `DISPONIVEL`, `SEPARADA`, `EM_USO` e `HIGIENIZACAO` (RN-03, sem manutenção); o estoque mínimo mede nesse recorte

- Decisão: Dois recortes: "Em estoque agora" (`DISPONIVEL`, e `saldo` nas peças por quantidade) e "Acervo apto total" (mais `saldo_fora` de `EM_USO` e `HIGIENIZACAO`). `MANUTENCAO`, `EXTRAVIADA` e `BAIXADA` nunca contam. O alerta de mínimo usa o acervo com a condição mínima de locação do tipo; a tela mostra também o "agora"
- Motivo: Segue a RN-03 (capacidade): peça em uso ou na higienização volta; peça em manutenção pode não voltar
- Alternativa descartada: Mínimo medido no "agora" (troca simples se o usuário pensar o mínimo como "o que está na prateleira")
- Fase: F3
- Marca: [REVISAR]

## D-099: Estoque mínimo em `Variante.estoqueMinimo` (nulo = sem alerta); alerta calculado na leitura, sem tabela e sem e-mail

- Decisão: Inteiro de 0 a 100 000 (CHECK `variante_estoque_minimo`), editado por `ADMIN` e `ALMOXARIFE` no diálogo da variante e em "Definir mínimo" nos alertas. Alerta quando as aptas no acervo ficam abaixo do mínimo, `ZERADO` antes de `ABAIXO`; a variante sem nenhuma peça aparece zerada. Aparece na tela de alertas, nos cartões do painel e do Início e no contador do menu (D-115)
- Motivo: Calcular na leitura evita tabela que precisa ser mantida a cada movimento
- Alternativa descartada: Tabela de alertas atualizada pelo motor; mínimo por condição ou por local (EVOLUCOES)
- Fase: F3
- Marca: -

## D-100: CSV para o Excel em pt-BR: `;`, BOM, CRLF, proteção contra fórmula só em texto, centavos com vírgula, data `dd/mm/aaaa`; uma função no shared

- Decisão: `gerarCsv` em `packages/shared/src/comum/csv-exportacao.ts`, usada no servidor (unidades, saldos, relatório da contagem) e no navegador (blocos do painel, sem rota nova). Célula de texto que começa com `=`, `+`, `-`, `@`, tabulação ou `\r` ganha apóstrofo; número nunca (o `-2` da divergência continua número). Resposta do servidor com `text/csv; charset=utf-8`, `attachment` com nome datado no fuso do negócio e `no-store`
- Motivo: O Excel em pt-BR abre `;` com BOM sem assistente; proteger número quebraria as contas da planilha
- Alternativa descartada: XLSX gerado no servidor; proteção em toda célula
- Fase: F3
- Marca: -

## D-101: Painel por SQL na hora da leitura, sem tabela de fatos; período e amostra em todo bloco; barras em CSS com rótulo direto

- Decisão: Um método e uma rota por bloco (`/painel/resumo`, `condicao`, `envelhecimento`, `tamanhos`, `valor`, `paradas`, `fila`, `acuracidade`, `perdas`), `meses` de 1 a 36 onde há período. Envelhecimento pelo estado atual por lote e modelo (sem série histórica). Barras horizontais em degraus de cinza com rótulo e número escritos e a tabela com os mesmos números embaixo; nenhuma biblioteca de gráfico. Regras de cada bloco na D-111
- Motivo: Volume pequeno; o número sai sempre do livro e das projeções atuais, sem tabela para manter
- Alternativa descartada: Tabela de fatos atualizada por movimento; biblioteca de gráficos
- Fase: F3
- Marca: -

## D-102: Componentes novos no `packages/ui`: `StatCard`, `BarraDeValor`, `ExportarCsvButton`; sem seleção de linhas no `DataList`

- Decisão: `StatCard` com estado de atenção (ícone e texto, não só cor), de erro e de carregamento e link opcional; `BarraDeValor` com `role="img"` e rótulo completo; `ExportarCsvButton` com nome datado (`nomeComData`), estado de envio e confirmação. Na correção da crítica, `DetailTabs` ganhou aba mantida montada (`manterMontada`) e o título da página ficou focável. Contrato em `docs/planos/F3-contrato-ui.md`
- Motivo: Só entra no pacote o que a fase usa (D-076)
- Alternativa descartada: Biblioteca de cartões e gráficos de terceiros
- Fase: F3
- Marca: -

## D-103: Menu: grupo Estoque com 3 itens (Painel de estoque, Inventários, Alertas); regra de recolher inalterada (D-078)

- Decisão: O grupo vem depois de Almoxarifado. Itens por papel: `ADMIN` 18, `ALMOXARIFE` 17, `ATENDENTE` 10; os três seguem com os grupos recolhidos. Alertas leva contador em texto (D-115)
- Motivo: A regra de recolher continua decisão pendente do usuário (F1-SHELL-01, F2-SHELL-01)
- Alternativa descartada: Mudar a regra de recolhimento na própria fase
- Fase: F3
- Marca: [REVISAR]

## D-104: Trazidos do EVOLUCOES por cair no mesmo código

- Decisão: Peça `EXTRAVIADA` que reaparece (pela contagem, linha 21); `StatCard` e painel do almoxarifado; exportar CSV de unidades e saldos (o de movimentos continua no EVOLUCOES); rótulos diretos nos gráficos monocromáticos; resumo do estoque no Início (completa F0-INICIO-02 e a parte que faltava do F0-INICIO-01); `corFixa` no item de kit (D-047). Ficam no EVOLUCOES: seleção de linhas no `DataList`, export de movimentos, F1-SHELL-01 e F2-SHELL-01
- Motivo: Corrigir junto do código que a fase já toca custa menos que reabrir depois
- Alternativa descartada: Deixar todos no EVOLUCOES
- Fase: F3
- Marca: -

## D-105: Seed de exemplo do estoque ligado por variável, só sem contagens, sempre pelos services; preenche `estoqueMinimo` só onde é nulo

- Decisão: `SEED_ESTOQUE_EXEMPLO`, aborta em produção, roda depois dos seeds do catálogo e do almoxarifado. Cria pelo `ContagensService` e pelo `AprovacaoService` uma contagem aprovada na Arara A (falta, local trocado e faixas sobrando), uma aberta e cega na Arara B e uma cancelada; define o mínimo de 6 variantes com o campo nulo. Termina com a conferência de consistência. Conferência prévia das peças na D-113
- Motivo: Dá dados para demonstrar o painel e a contagem sem abrir porta de escrita fora dos services. Escrever o mínimo em variante existente é exceção à D-055, restrita a campo nulo e novo
- Alternativa descartada: SQL direto nas tabelas de contagem
- Fase: F3
- Marca: -

## D-106: `contagem_item.texto` e `contagem_item.caso` gravados uma vez na aprovação, nunca regerados (migration `0011_contagem_item_texto`)

- Decisão: A aprovação grava o texto da classificação (só em `PENDENCIA` e `ALTERADO`) e a linha da tabela do §2.4 que classificou o item (`caso`, só no banco). O relatório e a tela da contagem aprovada leem o texto gravado. A `0011` acrescenta os CHECKs `contagem_item_texto` (texto só com situação `PENDENCIA` ou `ALTERADO`), `contagem_item_caso` (1 a 15), refaz `contagem_item_contado` com os quatro campos (`qtd_contada`, `seq_contagem`, `contado_por_id`, `contado_em`) todos nulos ou todos preenchidos (F3-REV-03) e cria `contagem_item_lida_com_local` (unidade lida sempre com local contado)
- Motivo: A contagem aprovada é registro de auditoria: mudar o texto no código não pode reescrever o que o aprovador viu; o CHECK da `0010` aceitava item contado com só um dos três campos
- Alternativa descartada: Regerar o texto a cada leitura a partir da situação
- Fase: F3
- Marca: -

## D-107: Contagem aberta: item ainda não contado fica sem situação e fora do resumo, salvo `ALTERADO`; na cega aberta as unidades vêm sem `origem` e sem local do retrato

- Decisão: Na contagem `ABERTA` não cega só o item contado, ou o alterado depois da marca, recebe situação; os textos que mandavam "reabra a contagem" saíram. Na cega aberta nenhum item recebe situação (D-092). Na cega aberta a resposta das unidades omite `origem` e `local` e o progresso omite os contadores de encontrados, porque os dois diriam se a peça lida era esperada e onde o sistema a tinha (F3-REV-04). O balde mantém o local, que é parte da chave do que se conta
- Motivo: Falta antes do encerramento é só peça ainda não lida; chamar de falta assusta quem conta e vaza o retrato
- Alternativa descartada: Classificar tudo ao vivo enquanto a contagem está aberta
- Fase: F3
- Marca: [REVISAR]

## D-108: Unidade encontrada (fora do retrato) guarda em `local_id` onde o sistema a tinha no momento da leitura; `qtdSistema` exibido é o da divergência

- Decisão: Para item `ENCONTRADO` de unidade, `local_id` recebe o local do sistema na hora da leitura (releitura atualiza junto com a marca); é o "Local no sistema" das divergências (F3-INVENTARIO-02). A esperada mantém o local do retrato. Com o item classificado, o `qtdSistema` da resposta é o número contra o qual a divergência foi calculada (o atual, ou o gravado na aprovação); sem classificação, o do retrato. Fora da cega, o filtro `localId` acha a unidade encontrada pelo local do sistema. Linhas antigas do banco de desenvolvimento com local nulo ficaram como estão
- Motivo: "Local diferente" sem dizer de onde a peça saía e "No sistema 0, Contadas 1, Diferença 0" eram P1 da crítica
- Alternativa descartada: Coluna nova para o local do sistema da encontrada; migrar as linhas antigas do dev
- Fase: F3
- Marca: -

## D-109: Progresso da contagem separa o esperado do encontrado

- Decisão: Além de `unidadesLidas` e `baldesContados` (que somam os dois), o progresso traz `unidadesEsperadasLidas`, `baldesEsperadosContados`, `unidadesEncontradas` e `baldesEncontrados`, ausentes na cega aberta. A tela escreve "X de Y peças esperadas lidas", o encontrado à parte, e não escreve contador zerado
- Motivo: Somar a peça encontrada ao esperado dava "1 de 0 grupos" (P1 da crítica)
- Alternativa descartada: Um contador só, com o encontrado somado
- Fase: F3
- Marca: -

## D-110: Zero posto ao encerrar sai sem "contado por" e "contado em"

- Decisão: Em todo item com `zerado_no_encerramento` (unidade não lida e balde do "considerar zero") a API e o relatório devolvem `contadoPor` e `contadoEm` nulos (F3-EXPORTAR-03). No banco o item guarda quem encerrou e quando, porque o CHECK `contagem_item_contado` exige os quatro campos juntos (D-106)
- Motivo: Quem encerrou não contou a falta; o relatório dizia o contrário
- Alternativa descartada: Gravar nulo no banco (quebraria o CHECK de item contado)
- Fase: F3
- Marca: -

## D-111: Regras de cálculo dos blocos do painel

- Decisão: Peças no acervo contam as peças físicas (sem extraviadas e baixadas), sem olhar o `ativo` do catálogo. Paradas: só peça cujo primeiro movimento é anterior ao corte; listas até 500 linhas na API e 50 na tela, com o aviso "Mostrando 50 de N. O CSV traz todas."; peças por quantidade contam pela saída da variante desde o primeiro movimento dela, mesmo que parte das peças tenha entrado depois (limitação escrita na amostra, F3-REV-19). Valor de peça por quantidade a custo médio ponderado das entradas da variante; peça sem custo fica fora da soma e é escrita à parte, nunca como R$ 0,00 (F3-PAINEL-02). Acuracidade ignora itens `ALTERADO`. `contagensAbertas` soma `ABERTA` e `EM_REVISAO`. Fila de higienização e manutenção conta os dias desde a entrada no status: movimento que não muda o status (troca de condição lá dentro) não reinicia (F3-REV-11). Perdas: `BAIXA` de peça já `EXTRAVIADA` não conta de novo, porque já contou no extravio ou na falta de inventário (F3-REV-12); a extraviada que reaparece continua contada como perda no período. Corte de meses no fuso do negócio, com o dia limitado ao fim do mês (31/03 menos 1 mês é 28/02, F3-REV-18)
- Motivo: Cada regra fecha um caso em que o número enganava (dupla contagem, zero que era desconhecido, dias zerados por movimento interno)
- Alternativa descartada: Descontar a perda quando a peça reaparece; corte de meses no relógio do servidor
- Fase: F3
- Marca: [REVISAR]

## D-112: Exportações: teto de 20 000 linhas também em saldos; colunas do CSV de saldos renomeadas; relatório da contagem com o texto gravado

- Decisão: Unidades e saldos conferem o total por `COUNT` antes de gerar e acima de 20 000 linhas respondem 409 em `q` ("filtre antes de exportar"); o plano só previa o teto em unidades. O CSV de saldos tem uma linha por variante, com as colunas "Em estoque" e "Qtd. de locais" (antes "No almoxarifado" e "Locais"; planilha montada sobre o nome antigo quebra). O relatório da contagem usa o texto gravado na aprovação (D-106) e ordena por situação. O CSV de montáveis tem uma linha por item, com a célula de cor vazia quando o kit não tem cor de turma
- Motivo: Os nomes das colunas seguem os da tela; sem teto, o saldo de um acervo grande travaria a resposta
- Alternativa descartada: Exportar em segundo plano com aviso por e-mail
- Fase: F3
- Marca: -

## D-113: Seed do estoque confere todas as peças que lê antes da primeira escrita (complementa a D-105)

- Decisão: As variantes, unidades e locais que os exemplos usam são resolvidos e conferidos antes de abrir a primeira contagem; as contagens passam pelos services reais (abrir, ler, contar, encerrar, aprovar, cancelar) (F3-REV-17)
- Motivo: Falha no meio do seed deixaria contagem pela metade, e a segunda execução não agiria porque já existe contagem
- Alternativa descartada: Gravar e desfazer em caso de erro
- Fase: F3
- Marca: -

## D-114: Admin da contagem e do painel: comportamentos técnicos

- Decisão: Leitura enviada um código por POST, numa fila serial; a aba Contar fica montada nas outras abas, e Encerrar fica bloqueado, com o motivo escrito, enquanto há leitura na fila ou número sem salvar (F3-REV-14, F3-REV-15). O rascunho da contagem por quantidade vive fora do formulário, para buscar, paginar, adicionar grupo e recarregar não apagarem o que foi digitado (F3-REV-10). Um 409 de estado recarrega a contagem e mostra as ações do estado atual; falha na recarga com dados na tela vira aviso, não tela de erro (F3-REV-13, F3-REV-16). O diálogo de aprovação tem Aprovar como botão comum (não é o padrão do Enter) e foco inicial em Voltar. "Todos os tipos" na abertura é um valor sentinela no `Select`. Divergências agrupadas por situação, cada grupo paginado pelo filtro `situacao`. Kit, cor, recorte, aba e os meses de cada bloco (`mesesParadas`, `mesesPerdas`, `mesesAcuracidade`) ficam na URL. A cor fixa no editor de kit sugere as cores das variantes do item (até 100). A ficha da unidade mostra "Ajuste de inventário (contagem N)" com uma consulta extra, feita só para quem pode contar
- Motivo: Leitura perdida ou número apagado numa contagem é retrabalho físico; um POST por código deixa a recusa de cada peça na própria linha
- Alternativa descartada: Lote de códigos por envio; rascunho dentro do `react-hook-form`
- Fase: F3
- Marca: -

## D-115: Admin da contagem e do painel: o que cada papel vê e o vocabulário

- Decisão: Quem não aprova não vê Aprovar: vê Reabrir em destaque, Cancelar e o aviso de que a contagem aguarda aprovação do administrador. O atendente vê "Peças no acervo" no lugar de "Valor do acervo", e o bloco de valor nem é pedido à API. O contador de Alertas no menu usa `resumo.abaixoDoMinimo`, só para quem vê o item, com o texto "N abaixo do mínimo". Na tela, "grupo de peças" substitui "balde" (o termo continua no código e nesta documentação)
- Motivo: Botão desabilitado que nunca se habilita para o papel é ruído; "balde" é jargão interno que a equipe não usa
- Alternativa descartada: Aprovar desabilitado com motivo para o almoxarife; "balde" na tela
- Fase: F3
- Marca: [REVISAR]

## D-116: Na F3, como nas D-039, D-058 e D-089, os achados baratos da crítica e da revisão foram corrigidos na própria fase

- Decisão: Corrigidos os 2 P1, os 14 P2 e 40 P3 da crítica de UI (commits `931eb33` a `9d7dcd3`) e os achados da revisão de código citados nas D-106 a D-115. Foram para o EVOLUCOES 22 P3 da crítica (4 com parte corrigida), os achados da revisão que pedem mudança de API ou desempenho, e os achados anteriores à F3 vistos pela avaliação automática
- Motivo: Corrigir perto do código recém-escrito custa menos; o que ficou é redesenho, decisão de glossário ou exige campo novo na API
- Alternativa descartada: Mandar todos os P2 e P3 para EVOLUCOES
- Fase: F3
- Marca: -

## D-117: Imagens de produção: uma imagem da API com as ferramentas, e o admin servido por um Caddy interno

- Decisão: `deploy/Dockerfile` com dois alvos. `api`: instala só a API e o shared (`pnpm install --filter "@becas/api..."`), com as devDependencies, e a mesma imagem roda a API, as migrations (`prisma migrate deploy`), a criação do primeiro ADMIN (`tsx prisma/seed.ts`) e a conferência do estoque (`tsx prisma/verificar-estoque.ts`). Sem `pnpm` em tempo de execução: os comandos chamam `./node_modules/.bin`. `web`: build do admin e um `caddy:2.10-alpine` que serve o estático e repassa `/api` para a API, com cache longo só em `/assets/*` e cabeçalhos `nosniff`, `X-Frame-Options` e `Referrer-Policy`. Healthcheck da API por `node -e fetch(...)` (a imagem slim não tem curl)
- Motivo: `pnpm deploy` empacota pelo `.gitignore`, que tira o `dist` da API e do shared; `prisma` e `tsx` são devDependencies; uma imagem só garante que migration, seed e API saem do mesmo commit. A imagem fica com 1,17 GB (EVOLUCOES)
- Alternativa descartada: Imagem enxuta só com dependências de produção mais uma imagem de ferramentas; mover `prisma` e `tsx` para `dependencies`; servir o admin pela própria API
- Fase: F4
- Marca: -

## D-118: A borda alcança só o container `web`, por rede externa ou loopback; a API confia em dois proxies

- Decisão: O Caddy de borda do servidor ganha um bloco de site que repassa tudo para `becas-web:80`. Duas variantes, escolhidas no `COMPOSE_FILE` do `deploy/.env` depois do inventário: Caddy em container, com a rede externa `becas_borda` (padrão, nenhuma porta no host) e alias `becas-web`; Caddy no host, com o `web` publicado só em `127.0.0.1:WEB_PORTA`. A cadeia tem dois proxies (borda e Caddy interno), então `TRUST_PROXY=2`, fixo no Compose; o Caddy interno tem `trusted_proxies static private_ranges` para acrescentar o próprio salto ao `X-Forwarded-For` em vez de sobrescrever. Medido no ensaio com o mesmo Express: `req.ip` é o do cliente, um `X-Forwarded-For` forjado pelo cliente é descartado pela borda, `req.host` é o host original e o refresh com `Origin` passa (200) e de outro host é barrado (403). Resolve o F0-REV-02 (EVOLUCOES), que previa `TRUST_PROXY=1` antes de existir o Caddy interno
- Motivo: Um ponto de entrada só deixa o snippet da borda trivial; o limite de tentativas do login depende do IP do cliente
- Alternativa descartada: Borda dividindo `/api` e estático para dois containers (`TRUST_PROXY=1`, mas a borda precisaria conhecer dois serviços); porta publicada em todas as interfaces
- Fase: F4
- Marca: [REVISAR] (a variante depende do inventário do servidor; a de loopback publica uma porta, ainda que só em 127.0.0.1, o que o CONTEXT §4.5 não prevê)

## D-119: Redis fica fora da produção até a fase que usar filas

- Decisão: O `compose.prod.yml` não sobe Redis. O de desenvolvimento continua com ele
- Motivo: Nenhum código usa Redis no almoxarifado; um container ocioso gasta RAM e entra no backup e nas atualizações sem servir a nada. Volta quando chegar o BullMQ (F8), no mesmo modelo de container próprio (D-015)
- Alternativa descartada: Subir o Redis já na v1
- Fase: F4
- Marca: -

## D-120: Backup diário num arquivo só, cifrado com chave pública, com banco, fotos e manifesto; restauro sempre num banco novo

- Decisão: Container `backup` (imagem `postgres:16-trixie` com `age` e `rclone`). Todo dia em `BACKUP_HORA` gera `becas-<data>.tar.age` com `pg_dump` em formato custom, as fotos copiadas do bucket e um manifesto (linhas de cada tabela e número de fotos). Cifra com `age` para as chaves públicas de `BACKUP_AGE_DESTINATARIO`: a chave privada fica fora do servidor e só é montada para restaurar. Retenção de 14 dias no servidor e 60 no destino externo; cópia externa por `rclone` para `BACKUP_DESTINO`, com o remoto em `deploy/rclone.env`; vazio, o log avisa a cada backup. Healthcheck: backup bem-sucedido nas últimas 26 horas. `restaurar.sh` restaura sempre num banco novo, confere as linhas contra o manifesto e, com `--producao`, troca por renomeação (o atual vira `becas_antes_<data>`, nada é apagado); `--fotos` devolve as fotos sem apagar nada; `testar-restauro.sh` faz o ciclo num banco de teste e o apaga. Ensaiado com desastre completo (`down -v` e restauro em stack novo)
- Motivo: As fotos ficam no MinIO e o banco aponta para elas, então um backup só do banco não restaura o sistema; cifra simétrica exigiria a senha no servidor; restaurar por cima do banco vivo deixaria o sistema sem volta se o restauro falhasse no meio
- Alternativa descartada: Só `pg_dump` com cron do host (mexe no servidor fora do projeto); `gpg` com senha no servidor; `pg_restore --clean` direto no banco de produção
- Fase: F4
- Marca: [REVISAR] (destino externo, horário e retenção são do humano)

## D-121: Migrations em produção pelo serviço `migrar`, rodado antes do `up` na atualização

- Decisão: O serviço `migrar` roda `prisma migrate deploy` e termina; a API depende dele com `service_completed_successfully`. No primeiro deploy, `up --wait` basta. Na atualização, o runbook roda `docker compose run --rm migrar` antes do `up`: medido no ensaio, um `up` com a migration falhando já tinha removido a API antiga (borda em 502); com o passo separado a falha para ali e a versão antiga segue atendendo. Rollback de versão com migration é restauro do backup feito imediatamente antes do deploy (as migrations do Prisma só andam para frente)
- Motivo: Migration falhando não pode derrubar o sistema que funcionava
- Alternativa descartada: Migrar na subida da API; escrever migrations de volta para cada mudança
- Fase: F4
- Marca: -

## D-122: Postgres de produção e do backup na mesma imagem-base, `postgres:16-trixie`

- Decisão: A tag fixa major e base do Debian, no servidor e na imagem do backup
- Motivo: `postgres:16` muda de base do Debian sozinha (no ensaio já era trixie); trocar a base troca a glibc, o que pode corromper a ordenação dos índices de texto de um banco existente. A mesma base no backup mantém o `pg_dump` alinhado ao servidor
- Alternativa descartada: `postgres:16` solto; `postgres:16-alpine` (musl muda a ordenação de texto)
- Fase: F4
- Marca: -

## D-123: API e backup acessam o MinIO com a credencial root do container

- Decisão: Na v1, `S3_ACCESS_KEY` e o remoto `minio` do rclone usam `MINIO_ROOT_USER` e `MINIO_ROOT_PASSWORD`. O MinIO só existe na rede interna do projeto, sem console (`MINIO_BROWSER=off`) e sem porta publicada
- Motivo: Criar usuário de serviço com política só do bucket pede um passo de `mc admin` no primeiro deploy; o MinIO não é compartilhado com nada (D-015)
- Alternativa descartada: Usuário de serviço por política desde a v1 (EVOLUCOES)
- Fase: F4
- Marca: [REVISAR]

## D-124: Na crítica geral do fim do Bloco P1, o P1 e os P2 baratos corrigidos na F4

- Decisão: Corrigidos o F4-VOCAB-01 (P1: a descrição de Saldos citava capelos, que são por unidade) e os P2 F4-PAINEL-01 (fila do painel dizia "parada", palavra do bloco de cima com outro sentido), F4-A11Y-02 (404 sem h1) e F4-UI-01 e -02 (alvos de toque do mínimo em Alertas e dos lotes em Fornecedores). Foram para o EVOLUCOES os P2 F4-VOCAB-02 e -03 (glossário, e o -03 muda coluna do CSV) e F4-A11Y-01 (título e foco por rota, mexe no roteador), e os 20 P3
- Motivo: Mesma regra das D-039, D-058, D-089 e D-116: o barato perto do código; o que pede decisão de glossário ou mudança estrutural fica registrado
- Alternativa descartada: Corrigir só o P1
- Fase: F4
- Marca: -

## D-125: Reserva com `origem_ref` opaco, sem chave para pedido

- Decisão: A reserva guarda `origem_ref` (texto não vazio) dizendo quem a pediu; não há FK para pedido porque o pedido só nasce na F6. A F6 decide se troca por FK ou mantém a referência
- Motivo: Construir a disponibilidade antes do pedido (ordem do roadmap) sem inventar o modelo do pedido agora
- Alternativa descartada: Criar uma tabela `pedido` mínima já na F5 (antecipa escopo da F6)
- Fase: F5
- Marca: [REVISAR]

## D-126: Na F5, só leitura por HTTP; reservar, confirmar e liberar são métodos do service

- Decisão: Rota nova só `GET /api/disponibilidade`. `reservar`, `reservarOuFalhar`, `confirmar` e `liberar` ficam no `DisponibilidadeService`, exportado pelo módulo, para os pedidos (F6) e o portal (F8)
- Motivo: Uma rota de escrita sem pedido criaria reservas sem dono, que ninguém libera
- Alternativa descartada: `POST /api/reservas` genérico
- Fase: F5
- Marca: -

## D-127: Período de bloqueio calculado na reserva e gravado nela

- Decisão: `inicio = retirada − prepDias` e `fim = devolucao + higienizacaoDias`, dias inclusivos, com os buffers do tipo no momento da reserva, gravados em `reserva.inicio` e `reserva.fim`
- Motivo: Mudar o buffer do tipo depois não pode encolher nem esticar reservas já aceitas, e o índice GiST filtra pelo período sem recalcular
- Alternativa descartada: Recalcular o período a cada consulta com o buffer atual
- Fase: F5
- Marca: -

## D-128: Livre por nível de condição, exato (Hall com níveis aninhados)

- Decisão: Cada reserva grava a condição mínima efetiva. Para uma demanda que exige `L`, num dia, `livre(L) = max(0, min sobre os níveis l de L até o pior de U(≥l) − R(≥l))`. A decomposição por condição exata alimenta os montáveis na data
- Motivo: Somar tudo superestima (quem exige NOVA não usa USADA); descontar pelo pior caso subestima. Com níveis aninhados, a condição de Hall é exata
- Alternativa descartada: Capacidade única por variante, sem condição; alocar unidades concretas já na reserva
- Fase: F5
- Marca: [REVISAR]

## D-129: Sem tela na F5

- Decisão: A disponibilidade entra só no domínio, na API e no recorte `DATA` dos montáveis (por query). As telas que consultam vêm com os pedidos (F6) e o calendário (F7)
- Motivo: Uma tela de consulta solta, sem pedido, seria refeita na F6
- Alternativa descartada: Tela "Consultar disponibilidade" no admin
- Fase: F5
- Marca: -

## D-130: Trava consultiva por variante e negativa gravada na mesma transação, que confirma

- Decisão: `reservar` começa com `pg_advisory_xact_lock(hashtextextended('becas:reserva:' || variante_id, 0))` por variante, em ordem de id, em READ COMMITTED. Se algum item não cabe, grava as `demanda_negada` e confirma a transação sem reserva nenhuma (resultado discriminado, sem exceção)
- Motivo: N pedidos paralelos pela última peça dão exatamente 1 sucesso (testado com e sem a trava); a ordem fixa evita deadlock; a negativa não pode sumir num rollback (RN-09)
- Alternativa descartada: SERIALIZABLE com repetição (a negativa precisaria de outra transação); `SELECT ... FOR UPDATE` nas unidades (não cobre peças por quantidade)
- Fase: F5
- Marca: -

## D-131: Limites de datas da reserva

- Decisão: `retirada` de hoje (fuso do negócio) até hoje + 730 dias; `devolucao >= retirada`; no máximo 90 dias entre elas; hold padrão de 15 minutos (`LIMITES_RESERVA` em `packages/shared`)
- Motivo: Barra datas digitadas erradas (ano trocado) e mantém o cálculo por dia limitado
- Alternativa descartada: Sem limite superior
- Fase: F5
- Marca: [REVISAR]
