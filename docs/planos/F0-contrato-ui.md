# Interface pública do `@becas/ui` na F0 (como implementado no lote C)

Complementa o §6 de `F0.md`. Base de consumo do admin (lote D).

## Entradas do pacote
`@becas/ui` (`.`), `@becas/ui/theme.css`, `@becas/ui/testing`.

## Como o app consome
- CSS do app: só `@import '@becas/ui/theme.css';`. O `theme.css` **já inclui** `@import 'tailwindcss'` e `@source` dos componentes. Não importar `tailwindcss` de novo nem `tw-animate-css` (isso substitui o `index.css` descrito no §7 do plano).
- Raiz do app: `QueryClientProvider`, `ThemeProvider` (next-themes, `attribute="class"`), `TooltipProvider` (**obrigatório**: o `RowActions` quebra sem ele) e `<Toaster />`.
- Teste do design system do app: `lerFontes(pastaSrc, '/src')` + `verificar(fontes)` de `@becas/ui/testing`, exigindo pelo menos 10 arquivos (leitura por `node:fs`, sem `import.meta.glob`).

## Exports
- `cn`.
- Primitives: `AlertDialog*`, avatar, `Badge`/`badgeVariants`, `Button`/`buttonVariants`, card, collapsible, command (`CommandDialog` etc.), dialog (`Dialog`, `DialogProtegerDescarte` etc.), dropdown-menu, `Input`, `Label`, select, `Separator`, sheet, `Skeleton`, `Toaster`, table, `Tooltip`/`TooltipProvider`.
- `DataList<T>`: `{ controls: ListControls; columns: Column<T>[]; result?: Paginado<T>; isLoading: boolean; isError?: boolean; getRowId(row): string; searchPlaceholder?; emptyMessage?; emptyAction?: ReactNode; errorMessage?; filters?: ReactNode; hideSearch?; toolbarEnd?; grid?; renderGrid? }`.
- `Column<T>`: `{ key; header; sortable?; className?; render(row); card?: 'title'|'actions'|'field'|'hidden'; cardLabel? }`. Uma coluna com `key: 'actions'` vira as ações no card.
- `RowActions`: `{ actions: RowAction[]; className? }`, com `RowAction = { tipo: 'visualizar'|'editar'|'duplicar'|'historico'|'extra'|'alternar'|'excluir'; label; icon: LucideIcon; onClick; destructive?; disabled?; hidden? }`. Também `ordenarAcoes`, `ORDEM_ACOES`, `TipoAcao`.
- `Field`: `{ label?; htmlFor?; error?; description?; required?; children; className? }`. Também `inputClassName`, `FieldSpacer`, `toTitleName`.
- `TextField` (RHF): `control`, `name`, `label?`, `placeholder?`, `required?`, `capitalize?`, `description?`, `autoComplete?`, `type?`, `disabled?`.
- `SelectField` (RHF): as mesmas props do `TextField` mais `options: {value,label}[]`.
- `FilterSelect`: `{ value: string; onChange(v: string); options: {value,label}[]; placeholder? }`. O `placeholder` vira o `aria-label`.
- `PageHeader`: `{ title; description?; actions?: ReactNode; className? }`.
- `EmptyState`: `{ icon?: LucideIcon; title; description?; action?: ReactNode; className? }`.
- `ErroCarga`: `{ mensagem?; onTentar?; className? }`. Sem `onTentar`, refaz as consultas ativas que falharam.
- `ErroDetalhe`: `{ naoEncontrado: boolean; mensagemNaoEncontrado?; mensagem?; onTentar? }`.
- Wizard:
  - `WizardSteps { steps: {key,label}[]; current: number }`;
  - `WizardFooter { isFirst; isLast; submitting?; submitLabel; onCancel; onBack; onNext; protegerDescarte? }`;
  - `ResumoRow { label; value }`;
  - `wizardFormProps({ isLast, onNext, onSubmit })`.
- `ThemeToggle`, `FullscreenLoader` (`role="status"`).
- `useListQuery(opcoes?: { filtros?: readonly string[]; pageSize?; sort?; order? }): ListControls`:
  - `ListControls = { query; filters: Record<string,string>; setSearch; toggleSort; setPage; setPageSize; setFilter(key, value|undefined); filtrado; limparFiltros }`;
  - estado na URL (`replace`). Para chamar a API: `{ ...controls.query, ...controls.filters }`;
  - `filtros` e as opções devem ser constantes de módulo.
- `useFiltrosUrl(padroes)`, `useDebouncedValue(valor, delay)`, `useDescarteProtegido(alterado, fallback?)`, `DescarteContext`.
- `@becas/ui/testing`: `parseTokens`, `compor`, `contraste`, `REGRAS`, `verificar(fontes)`, `lerFontes(pasta, prefixo)`, `EXEMPLOS_ACUSADOS`, `EXEMPLOS_LIMPOS`.

## Contraste real (D-026)
Os números bateram com a previsão da tabela do §6 do plano e nenhum token foi ajustado. A tabela oficial está no cabeçalho de `packages/ui/src/styles/theme.css`.
