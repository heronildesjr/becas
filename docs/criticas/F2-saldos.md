# Crítica F2: saldos (lista e detalhe)

Ver nota, método e destino em `F2-resumo.md`. Commit avaliado `49c5502`.

Conferido e sem achado: `Switch` "Só com saldo" ligado por padrão e com rótulo clicável; colunas de condição só das que têm valor (`condicoesPresentes`); números tabulares e "Em estoque" em negrito; valor vazio com hífen; detalhe com "Onde está" e "Movimentos" em `DetailTabs` ligadas à URL, frase que explica o que é cada linha ("um grupo de peças com a mesma condição e o mesmo lugar") e bloco "Fora do almoxarifado".

Limite da evidência: a cena `saldo-detalhe` pegou uma variante com um só local e nada fora; o caso de dois locais e peças fora, que o plano pede, foi visto só no código.

| ID | P | H | Onde | O quê | Correção | Situação |
|---|---|---|---|---|---|---|
| F2-SALDOS-01 | P2 | 8, celular | `baldes-da-variante.tsx`; `saldo-detalhe-390-claro` | No 390, a tabela "Onde estão as peças" corta a coluna Ações e o botão "Movimentar" na borda do cartão; só aparecem rolando a tabela de lado, e nada indica que dá para rolar. É a ação principal da tela. O mesmo componente aparece na aba "Por quantidade" da movimentação | Abaixo de `sm`, cada balde em duas camadas (condição e local; quantidade e "Movimentar" em largura total) | Corrigido em 66652f7 |
| F2-SALDOS-02 | P3 | 8 | `saldos-page.tsx`; `saldos-390-claro` | No 390, cada card tem 7 linhas, quase todas "-" (Seminova, Usada, Em uso, Higienização, Manutenção): dois cards por tela, para mostrar um número | No card, só os valores não nulos ("3 em estoque: 3 Nova") e "Nada fora" numa linha | EVOLUCOES |
| F2-SALDOS-03 | P3 | 8, 6 | `saldos-page.tsx:79-95`; `saldos-1440-claro` | As colunas por condição (Nova, Seminova, Usada) e por status fora do almoxarifado (Em uso, Higienização, Manutenção) ficam lado a lado sem separação: a soma de "Em estoque" só vale para as três primeiras, e isso não se vê | Cabeçalho agrupado ("No almoxarifado, por condição" e "Fora") ou uma borda entre os grupos | EVOLUCOES |
| F2-SALDOS-04 | P3 | 4 | `saldo-page.tsx`; `saldo-detalhe-1440-claro` | O subtítulo do detalhe junta três dados sem separador: "Borla 3 peças no almoxarifado 0 peças fora" lê como uma frase só | Separador entre os itens (ou "Borla. 3 no almoxarifado, nenhuma fora.") | Corrigido em 920f063 |
| F2-SALDOS-05 | P3 | 4 | `baldes-da-variante.tsx`; `saldo-detalhe-1440-claro` | "Movimentar" (com o ícone de reticências) abre um menu na linha da tabela, enquanto o §1.8 pede ações de linha em botões de ícone, sem dropdown. Aqui o menu se justifica (vários tipos por balde), mas o ícone de reticências junto do texto não diz que é um menu | Manter o menu, trocar o ícone por `ChevronDown` depois do texto e registrar a exceção à regra das ações de linha | Corrigido em 66652f7 |
