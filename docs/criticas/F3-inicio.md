# Crítica F3: Início

Ver nota, método e destino em F3-resumo.md. Commit avaliado 1fbca18.

Conferido e sem achado: seção "Estoque hoje" com título próprio acima dos passos; quatro cartões em grade `grid-cols-1` na base; cada cartão leva à tela do assunto só quando o papel a abre; "Abaixo do mínimo" com ícone e texto de atenção, não só cor; aviso "Parte do resumo não carregou" com caminho para o painel; o resumo não aparece para quem não lê o painel.

| ID | P | H | Onde | O quê | Correção | Situação |
|---|---|---|---|---|---|---|
| F3-INICIO-01 | P2 | 8 | `primeiros-passos.tsx:49-80`, `inicio-page.tsx:24-26`; `inicio-f3-1440-claro` | Os seis primeiros passos continuam na tela com "Feito" em todos. O plano (§6.3) diz que somem quando concluídos. Com o seed completo, metade da página é uma lista que não pede nada | Sem passos pendentes, esconder a lista (ou recolher numa linha "Primeiros passos concluídos" com "Ver") | Corrigido em 85ce7bc |
| F3-INICIO-02 | P3 | 1, 6 | `resumo-do-estoque.tsx:23-24`, `:40-50`; `inicio-f3-1440-claro` | O cartão de becas trunca o título ("Becas completas agora (Beca complet...") sem `title`, e não diz a cor: usa a primeira cor do primeiro kit (`cores[0]`), enquanto o painel escreve "cor Azul royal". Para uma loja com turmas de várias cores, "9" sem cor não responde à pergunta | Título "Becas completas agora"; legenda "Beca completa, Azul royal. 9 no acervo apto total" | Corrigido em 6839166 |
| F3-INICIO-03 | P3 | 8 | `resumo-do-estoque.tsx:52-79`; `inicio-f3-atendente-390-claro`, `shell-estoque-atendente-1440-escuro` | O atendente vê "Contagens abertas" (uma área que ele não abre) e "Repor ou rever o mínimo" (uma ação que não pode fazer). Os cartões não levam a lugar nenhum para ele | Por papel: para T, trocar "Contagens abertas" por "Em higienização" ou "Peças no acervo" e tirar o texto de ação do mínimo | Corrigido em 6839166 |
| F3-INICIO-04 | P3 | 4 | `primeiros-passos.tsx:73-80`; `inicio-f3-1440-claro` | "Estoque hoje" tem título (h2) e a lista de passos logo abaixo não tem. Os dois blocos têm larguras diferentes (grade cheia e `max-w-2xl`) | h2 "Primeiros passos" na lista, ou a lista some (F3-INICIO-01) | Corrigido em 85ce7bc |
