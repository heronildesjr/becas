# Crítica F3: exportar (unidades, saldos e CSV)

Ver nota, método e destino em F3-resumo.md. Commit avaliado 1fbca18.

Conferido e sem achado nos arquivos do roteiro (`divergencias.csv`, `painel-acervo-bloco1.csv`, `painel-composicao.csv`, `saldos.csv`, `unidades.csv`): BOM UTF-8 no início, separador `;`, acentos certos, números sem apóstrofo (`-1` continua número), datas `dd/mm/aaaa`; nome do arquivo sem acento e com a data; o botão fica no cabeçalho de Unidades e de Saldos e exporta o filtro atual; no 390, o botão vem antes dos filtros, com toque de 40 px.

| ID | P | H | Onde | O quê | Correção | Situação |
|---|---|---|---|---|---|---|
| F3-EXPORTAR-01 | P3 | 1 | `unidades-page.tsx:312-315`, `saldos-page.tsx:140`; `unidades-exportar-1440-claro`, `saldos-exportar-390-claro` | O botão não diz o que vai sair: filtro atual ou tudo, esta página ou todas, quantas linhas. Com filtro ligado longe da vista (F2-UNIDADES-01), quem exporta pode achar que levou o acervo inteiro | Rótulo "Exportar 51 unidades" (com o total da consulta), ou descrição curta "Exporta o filtro atual, todas as páginas" | EVOLUCOES (dizer filtro e total no botão pede contagem antes de exportar) |
| F3-EXPORTAR-02 | P3 | 4 | `roteiro/saldos.csv`; `saldos-exportar-390-claro` | O CSV de saldos chama "No almoxarifado" o que a tela chama "Em estoque", e a coluna "Locais" traz um número (quantos locais), não os nomes | Mesmo nome da tela; "Qtd. de locais", ou os nomes separados por vírgula | Corrigido em 9d7dcd3 |
| F3-EXPORTAR-03 | P3 | 2 | `roteiro/divergencias.csv` | Nas linhas de Falta, "Contado por" e "Contado em" vêm preenchidos (Almoxarife Critica, 18/12/2026) para peças que ninguém contou | Vazio em Falta de unidade; "Encerrada por" numa coluna à parte, se for o caso | Corrigido em 9d7dcd3 |
| F3-EXPORTAR-04 | P3 | 2, 4 | `painel-csv.ts`; `roteiro/painel-composicao.csv` | No CSV da composição, a coluna "Tipo" traz Obrigatório/Opcional, o que bate de frente com "Tipo de peça" do glossário. O arquivo não traz a hora do cálculo nem a amostra que a tela escreve, e a tabela "Por tamanho" não tem exportação | "Obrigatório" (Sim/Não); linhas de rodapé ou colunas com "Calculado em" e a amostra; botão de CSV também em "Por tamanho" | EVOLUCOES (CSV novo da tabela por tamanho e hora do cálculo) |
| F3-EXPORTAR-05 | P3 | 1 | `exportar-csv-button.tsx:69-86` | Quando o download dá certo, nada na tela confirma; num celular, o arquivo some na pasta de downloads sem aviso | `toast.success("CSV baixado: <nome do arquivo>")` | Corrigido em 91d27a7 |
