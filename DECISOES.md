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
