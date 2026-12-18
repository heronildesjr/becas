# Interface pública do `@becas/ui` na F3 (como implementado no lote C)

Complementa `F0-contrato-ui.md`, `F1-contrato-ui.md` e `F2-contrato-ui.md`. Tudo o que não aparece aqui ficou como antes (D-102).

## Exports novos
- `StatCard` (`components/stat-card.tsx`): `{ titulo: string; valor: ReactNode; descricao?: string; icone?: LucideIcon; href?: string; estado?: 'normal' | 'atencao' (padrão 'normal'); textoAtencao?: string (padrão "Precisa de atenção"); carregando?: boolean; className?: string }`.
  - `Card` em tamanho `sm`, título em `text-xs`, número em `text-2xl tabular-nums` e legenda em `text-xs`. O ícone é decorativo (`aria-hidden`).
  - `href` torna o cartão inteiro um `Link` do `react-router`, com anel de foco visível e borda mais escura no hover. Um único link por cartão.
  - `estado="atencao"` escreve uma linha em `text-warning` com o ícone `TriangleAlert` e o `textoAtencao`: a atenção nunca é só a cor. O cartão leva `data-estado` com o estado.
  - `carregando` troca o número e a legenda pelo esqueleto próprio (`Skeleton`), com `aria-busy="true"` e o texto "Carregando <título>" só para leitor de tela.
  - `EstadoStatCard` e `StatCardProps` exportados.
- `BarraDeValor` (`components/barra-de-valor.tsx`): `{ rotulo: string; valor: number; maximo: number; formato?: (valor: number) => string (padrão: inteiro em pt-BR); destaque?: boolean; className?: string }`.
  - Linha com rótulo, trilho `bg-muted` e número escrito ao lado (rótulo direto, sem legenda de cor). Barra em degrau de cinza: `bg-chart-3`, ou `bg-chart-1` com `destaque`.
  - `role="img"` com `aria-label` "<rótulo>: <valor formatado>". O texto dentro some para o leitor de tela, então a tela que usa mantém a tabela com os mesmos números logo abaixo (§5.2 do plano).
  - Largura em `style`, calculada por `larguraDaBarra`.
- `larguraDaBarra(valor, maximo): number`: pura. Percentual entre 0 e 100; máximo zero ou negativo, valor negativo ou não finito dão 0; acima do máximo fica em 100.
- `ExportarCsvButton` (`components/exportar-csv-button.tsx`): `{ nomeArquivo: string; gerar: () => string | Promise<Blob>; rotulo?: string (padrão "Exportar CSV"); disabled?: boolean; className?: string }`.
  - Botão `outline` com ícone `Download`. Durante a geração fica desabilitado, com `aria-busy`, ícone girando e o texto "Gerando CSV…".
  - `gerar` devolve o texto do CSV (de `gerarCsv` do `@becas/shared`, que já traz o BOM: o botão não acrescenta outro) ou um `Blob` vindo do servidor. Erro, inclusive síncrono, vira `toast.error("Não foi possível exportar o CSV.")` com a mensagem do erro na descrição.
  - O arquivo baixa com `nomeComData(nomeArquivo, hojeNoFuso())`.
- `nomeComData(base, hoje): string`: pura. Sem acento, em minúsculas, hífen no lugar de espaço e pontuação, sem `.csv` repetido; base vazia vira "exportacao". `("Painel: condição", "2026-12-18")` dá `painel-condicao-2026-12-18.csv`.
- `baixarBlob(blob, nomeArquivo)`: baixa um arquivo no navegador por um link temporário e libera a URL em seguida. Serve ao `baixarArquivo` do admin (rotas de exportação do servidor).

## Adaptações em relação à referência visual
- Props em português (`titulo`, `valor`, `estado`), sem variação percentual contra o período anterior: o painel da F3 não compara períodos.
- O destaque de atenção é linha com ícone e texto, não cor no número.
- O botão de exportar recebe a função que gera o arquivo, não a URL: o mesmo componente serve ao CSV gerado no navegador (blocos do painel) e ao baixado do servidor (unidades, saldos, divergências).

## Uso nas telas da F3
- Painel e Início: linha de `StatCard`s em grade `grid-cols-1` na base, depois `sm:` e `lg:`. "Abaixo do mínimo" com `estado="atencao"` quando o número é maior que zero, e `href` para a tela de alertas.
- Blocos do painel: `BarraDeValor` com `maximo` igual ao maior valor da série e a tabela com os mesmos números abaixo; `ExportarCsvButton` com `gerar` montando o texto por `gerarCsv` (colunas em `features/estoque/lib/painel-csv.ts`).
- Divergências, unidades e saldos: `ExportarCsvButton` com `gerar` chamando o `baixarArquivo` do admin.

## Testes
Rodam em ambiente node com `renderToStaticMarkup`, sem DOM: conferem marcação, ARIA e classes; a lógica fica em funções puras (`larguraDaBarra`, `nomeComData`). O clique, o download e o toast do `ExportarCsvButton` ficam para a crítica de UI no navegador (§9 do plano da F3).
- `components/stat-card.test.tsx`: título, número tabular, legenda, ícone decorativo, link no cartão inteiro, atenção com ícone e texto, esqueleto.
- `components/barra-de-valor.test.tsx`: `larguraDaBarra` (limites, máximo zero, inválidos), `aria-label` com valor formatado, rótulo e número escritos, degraus de cinza.
- `components/exportar-csv-button.test.tsx`: `nomeComData` e a marcação do botão (contorno, ícone, rótulo, desabilitado).
- `design-system.test.ts` continua verde com os arquivos novos, sem regra nova.
