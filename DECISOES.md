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
