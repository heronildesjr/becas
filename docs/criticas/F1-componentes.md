# Crítica F1: componentes (`packages/ui`)

Ver nota, método e destino em `F1-resumo.md`. Commit avaliado `5c54114`.

Conferido e sem achado: `Checkbox` (área de clique estendida, `data-[state=checked]`, foco visível), `CheckboxField` (rótulo ligado, `ref`, `aria-describedby`), `SelectField` em lista (`ref` no gatilho, por isso adicionar item leva o foco ao "Tipo de peça" novo), `DataList` (paginação só com mais de uma página e contagem com `aria-live`, fecham F0-UI-05 e F0-UI-06; coluna de ações ausente para quem só lê em tipos, grades e variantes).

| ID | P | H | Onde | O quê | Correção | Situação |
|---|---|---|---|---|---|---|
| F1-UI-01 | P2 | 8, 7 | `ui/dialog.tsx:132`; `grades-modal-390-claro`, `variantes-lote-390-claro` | O `DialogContent` rola inteiro (`max-h-[90svh] overflow-y-auto`): nos diálogos longos, no 390, o rodapé com a ação principal ("Salvar", "Criar 6 variantes") fica fora da tela, e listas internas com `max-h` próprio criam rolagem aninhada | Estrutura cabeçalho, corpo rolável e rodapé fixo (`grid-rows-[auto_minmax(0,1fr)_auto]`, só o corpo com `overflow-y-auto`); retirar os `max-h` internos (F1-GRADES-03, F1-VARIANTES-08) | Corrigido em 8444110 |
| F1-UI-02 | P3 | 4 | `ui/textarea.tsx:10`; `kit-editar-1440-claro` | `field-sizing-content` e a alça nativa de redimensionar ao mesmo tempo: o campo já cresce sozinho e a alça sugere outro comportamento | `resize-none` quando houver `field-sizing-content` (ou `resize-y` sem ele) | Corrigido em 4ee8cb6 |
| F1-UI-03 | P1 | 3, a11y (WCAG 2.4.3) | `ui/dialog.tsx:129` | Ao fechar um `Dialog` sem `DialogTrigger` (busca Ctrl+K, "Novo tipo de peça", Editar em ações de linha, provavelmente também o `AlertDialog`) o foco vai para o `body`: o Radix só devolve o foco ao `triggerRef` | No `Dialog` e no `AlertDialog` do ui, guardar `document.activeElement` ao abrir e, em `onCloseAutoFocus`, fazer `preventDefault` e focar o elemento guardado se ainda estiver no DOM, respeitando um `onCloseAutoFocus` passado pelo consumidor. Com teste | Corrigido em 9f0389a |
