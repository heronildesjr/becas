# Interface pública do `@becas/ui` na F1 (como implementado no lote C)

Complementa `F0-contrato-ui.md`. Tudo o que não aparece aqui ficou como na F0.

## Exports novos
- `Checkbox` (`ui/checkbox.tsx`, Radix): estado por `data-[state=checked]`, raio `rounded-sm`, área de toque ampliada por `after:`. Aceita as props do Radix (`checked`, `onCheckedChange`, `aria-invalid`, `aria-describedby`).
- `Textarea` (`ui/textarea.tsx`): `field-sizing-content`, `min-h-16`, `rounded-md`. Aceita as props de `textarea`.
- `NumberField` (RHF): `{ control; name; label?; min?; max?; step?; sufixo?; placeholder?; description?; required?; disabled? }`. Campo vazio grava `null` (nunca `undefined`); o valor `number` volta ao input. `ref`, `name` e `aria-required` ligados. O `aria-describedby` do erro e da descrição vai para o `input`, não para o contêiner do sufixo.
- `TextareaField` (RHF): `{ control; name; label?; placeholder?; required?; description?; disabled?; rows? (padrão 3); maxLength? }`. Valor `string`.
- `CheckboxField` (RHF): `{ control; name; label; description?; disabled? }`. Rótulo à direita (`Label` ligado por `htmlFor`), valor `boolean`, `aria-invalid` e `aria-describedby` (descrição e erro) no checkbox.
- `DetailPage { children }`: contêiner `mx-auto w-full max-w-6xl space-y-4`.
- `DetailHeader { backTo: string; backLabel?: string (padrão "Voltar"); title: ReactNode; meta?: ReactNode; actions?: ReactNode }`: h1 `text-xl font-semibold`. O Voltar é sempre um `Link to={backTo}`; no clique, se `window.history.state?.idx > 0`, faz `preventDefault()` e `navigate(-1)` (preserva filtros e página da lista). O histórico não é lido no render. Exige `react-router` (precisa de um Router acima).

## Mudanças em componentes existentes
- `SelectField`: nova prop opcional `onValueChange?: (valor: string) => void`, chamada depois de `field.onChange`. Serve para limpar campos dependentes sem `useEffect`.
- `DataList`: a paginação (texto "Página X de Y" e setas) só aparece com `meta.totalPages > 1`. A contagem "N resultados" continua sempre visível e ganhou `aria-live="polite"`. Fecha F0-UI-05 e F0-UI-06.

## Uso nos formulários
- Em listas (`useFieldArray`), o `name` é o caminho completo (`itens.0.qtd`): ele vira o `id` do controle e o `htmlFor` do rótulo.
- Valores sentinela para "nenhum" em `SelectField` (o Select do Radix não aceita valor vazio) são responsabilidade do formulário.
- Preferir `useWatch({ control, name })`; `watch()` do RHF reprova o lint com `eslint-plugin-react-hooks`.

## Não entram na F1 (D-054)
`DetailTabs`, `Tabs`, `Switch`, `Popover` e combobox ficam para o primeiro consumidor real (ficha da unidade, F2).

## Testes
`form/campos.test.tsx` (NumberField, TextareaField, CheckboxField e `onValueChange`), `detail.test.tsx`, `data-list.test.tsx` (uma página sem setas, duas com setas, contagem com `aria-live`). O piso de arquivos lidos por `design-system.test.ts` subiu de 25 para 45.
