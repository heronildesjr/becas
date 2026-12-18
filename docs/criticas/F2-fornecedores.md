# Crítica F2: fornecedores

Ver nota, método e destino em `F2-resumo.md`. Commit avaliado `49c5502`.

Conferido e sem achado: `DataList` com busca, filtro de situação e ordenação; ações de linha em botões de ícone (Editar, Desativar ou Reativar com ícones de alternar, destrutiva no fim); situação em badge com texto; contato vazio com hífen; criar e editar em diálogo; "Cadastrar fornecedor" também acessível no passo 1 da nova entrada.

| ID | P | H | Onde | O quê | Correção | Situação |
|---|---|---|---|---|---|---|
| F2-FORNECEDORES-01 | P3 | 6, IA | `fornecedores-page.tsx`; `fornecedores-1440-claro` | A coluna Lotes é só um número: para ver as entradas de um fornecedor é preciso ir a Entradas e escolher o filtro à mão | O número como link para `/almoxarifado/entradas?fornecedorId=<id>` | Corrigido em 920f063 |
