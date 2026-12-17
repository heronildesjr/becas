# Interface pública do `@becas/ui` na F2 (como implementado no lote C)

Complementa `F0-contrato-ui.md` e `F1-contrato-ui.md`. Tudo o que não aparece aqui ficou como antes.

## Exports novos
- `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent` (`ui/tabs.tsx`, Radix): variante de linha, com sublinhado na aba ativa (`data-active`), foco visível e rolagem horizontal da lista em tela estreita. Aceitam as props do Radix (`value`, `onValueChange`, `defaultValue`). Só o painel da aba ativa tem conteúdo.
- `Switch` (`ui/switch.tsx`, Radix): trilho `h-5 w-9` e polegar `size-4` na escala padrão, estado por `data-checked` e `data-unchecked`, área de toque ampliada por `after:`. Aceita as props do Radix (`checked`, `onCheckedChange`, `disabled`, `aria-label`). Sem rótulo próprio: quem usa liga um `Label` por `htmlFor` ou passa `aria-label`.
- `Popover`, `PopoverTrigger`, `PopoverAnchor`, `PopoverContent` (`ui/popover.tsx`, Radix): `rounded-lg`, `shadow-overlay`, `data-open:animate-pop-in` e `data-closed:animate-pop-out`. `PopoverContent` aceita `align` (padrão `start`) e `sideOffset` (padrão 4) e expõe `--radix-popover-trigger-width`.
- `ComboboxField` (RHF): `{ control; name; label?; placeholder? (padrão "Selecione…"); required?; description?; disabled?; textoVazio? (padrão "Nenhum resultado."); podeLimpar?; onValueChange?(valor, opcao | null) }` mais uma de duas origens:
  - `options: readonly OpcaoCombobox[]`: lista local, filtrada no cliente por `filtrarOpcoes`.
  - `onSearch: (texto: string) => Promise<OpcaoCombobox[]>`: busca remota com atraso de 250 ms (`ATRASO_BUSCA_COMBOBOX_MS`), estados "Buscando…", vazio e falha. Chamada na abertura com texto vazio. Não precisa ser estável entre renders. `selecionadaInicial?: OpcaoCombobox` dá o rótulo do valor que o formulário já tem ao montar (edição); sem ela o campo mostra o placeholder.
  - O valor do formulário é o `value` da opção (`string`), ou texto vazio sem escolha. O botão de limpar (`podeLimpar`) é irmão do gatilho, nunca filho dele (sem interativo dentro de interativo). O pacote não conhece a API: a função de busca vem de fora.
- `OpcaoCombobox { value: string; label: string; descricao?: string }`: `descricao` é a linha secundária (código, caminho).
- `filtrarOpcoes(opcoes, texto)`: pura. Sem acento, sem caixa, todos os termos presentes no rótulo ou na descrição, em qualquer ordem; texto vazio devolve tudo.
- `DetailTabs { abas: readonly AbaDetalhe[]; rotulo? (padrão "Seções"); parametro? (padrão "aba") }`: abas ligadas ao parâmetro `?aba=` da URL. A primeira é a padrão e não deixa parâmetro; valor desconhecido cai nela. Troca de aba usa `replace` (não acumula histórico) e preserva os outros parâmetros. Exige `react-router`.
- `AbaDetalhe { id: string; rotulo: string; contagem?: number; conteudo: ReactNode }`: `contagem` aparece ao lado do rótulo, inclusive o zero.
- `abaAtual(parametros: URLSearchParams, abas, parametro = 'aba'): string` e `PARAMETRO_ABA`: a regra pura de qual aba abrir.
- `DetailSection { title; description?; actions?; children }`: bloco `rounded-lg border bg-card p-4` com `h2` ligado por `aria-labelledby`.
- `DateField` (RHF): `{ control; name; label?; min?; max?; description?; required?; disabled? }`. Campo nativo `type="date"`; valor `string` "YYYY-MM-DD" (vazio é `""`). `min` e `max` no mesmo formato.
- `MoneyField` (RHF): `{ control; name; label?; placeholder? (padrão "0,00"); description?; required?; disabled? }`. Valor do formulário em centavos (`number`, ou `null` com o campo vazio); prefixo `R$` decorativo; `inputMode="decimal"`; formata ao sair do campo e mostra o texto cru enquanto edita. Texto que não é valor grava `NaN`, para o schema do formulário acusar (`centavosSchema` do shared diz "Informe um valor"). Conversão por `centavosDeTexto` e `formatarCentavos` do `@becas/shared`.
- `textoDeCentavos(valor)`: pura. `8550` vira `"85,50"` (sem o prefixo); nulo, indefinido e `NaN` viram `""`.

## Mudanças em componentes existentes
- `DataList`: nova prop `isFetching?: boolean`. Com dados na tela (`!isLoading` e resultado presente), a tabela, os cards e a grade ganham `aria-busy="true"` e `opacity-60`, sem trocar o conteúdo por esqueleto. No primeiro carregamento vale o esqueleto de sempre. Fecha F0-USUARIOS-04 quando as listas passam o `isFetching` do `useListQuery`.
- `styles/theme.css`: bloco `@media print` que força os tokens neutros claros (fundo branco, texto preto, borda e campo escuros, `--shadow-tint` transparente), zera margem e padding de `html` e `body` e liga `print-color-adjust: exact`. Os semânticos (`destructive`, `success`, `warning`, `info`) ficam como estão. Novo utilitário `area-de-impressao` (largura total, sem limite de largura, sem moldura, sem sombra, só na impressão). O que não vai ao papel leva `print:hidden` (variante nativa do Tailwind). O teste de contraste continua lendo os blocos `:root` e `.dark` da tela, que não mudaram.

## Adaptações em relação à referência visual
- Sem classes do `tw-animate-css`: o popover usa `data-open:animate-pop-in` e `data-closed:animate-pop-out`.
- Sem medidas arbitrárias no interruptor (`h-5 w-9`, `size-4`).
- O combobox não aninha botão em botão: o limpar é irmão do gatilho.
- O contador das abas usa `rounded-md`.

## Uso nos formulários
- `useWatch({ control, name })` em vez de `watch()` (lint de hooks).
- `ComboboxField` com `onValueChange` serve para limpar campos dependentes (variante nova, local novo) sem `useEffect`.
- Lista de itens (`useFieldArray`): `name` é o caminho completo (`itens.0.localId`), que vira o `id` do gatilho e o `htmlFor` do rótulo.

## Testes
Rodam em ambiente node com `renderToStaticMarkup`, sem DOM: conferem marcação, ARIA e classes; a lógica fica em funções puras (`filtrarOpcoes`, `abaAtual`, `textoDeCentavos`). A interação de teclado dos primitivos (`radix-ui`, `cmdk`) e o efeito de busca remota do combobox não são retestados aqui: ficam para a crítica de UI no navegador (§9 do plano da F2).
- `ui/tabs.test.tsx`, `ui/switch.test.tsx`, `ui/popover.test.tsx`.
- `form/combobox-field.test.tsx`, `form/date-field.test.tsx`, `form/money-field.test.tsx`.
- `detail.test.tsx` (casos novos de `abaAtual`, `DetailTabs` e `DetailSection`), `data-list.test.tsx` (recarga visível), `styles/impressao.test.ts`.
- `design-system.test.ts` continua verde com os arquivos novos.
