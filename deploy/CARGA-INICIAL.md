# Carga inicial do acervo real

Roteiro para levar o acervo físico para o sistema depois do primeiro deploy
([README.md](README.md) §3): cadastro, importação, etiquetagem e primeira contagem. Tudo pelo admin,
com o sistema já em produção e o ADMIN criado. Nada aqui apaga dado: erro de carga se corrige por
movimento ou pela contagem, como no uso normal.

Sugestão de ritmo: fazer um **piloto com um tipo de peça** (por exemplo, capelos de uma arara) do
passo 1 ao 6, conferir, e só então carregar o resto.

## 1. Levantamento (antes de abrir o sistema)

Responder, com o acervo na frente, as perguntas do `CONTEXT.md` §6 que ainda estão em aberto:

| Pergunta | Onde a resposta entra |
|---|---|
| Quais tipos de peça existem e quais valem etiqueta individual | Tipo de peça: rastreio **por unidade** (beca, capelo, pelerine) ou **por quantidade** (faixa, borla) |
| Quais grades de tamanho (PP a XGG, 54 a 62 cm, Único) | Grades e tamanhos |
| Modelos e cores de cada tipo | Modelos e variantes |
| Como está organizado o espaço (salas, araras, estantes, caixas) | Locais (árvore) |
| A peça já tem etiqueta ou código | Coluna `codigo` da planilha (passo 3) |
| Condição de cada peça (Nova, Seminova, Usada, Desgastada, Inservível) | Coluna `condicao` da planilha |
| Quais peças formam a beca completa | Kits |

O rastreio de um tipo **não muda depois que ele tem estoque**: decidir antes de importar.

## 2. Cadastro, nesta ordem

1. **Usuários** (só ADMIN): uma conta por pessoa da equipe, com o papel certo (ADMIN aprova
   inventário; ALMOXARIFE movimenta e conta; ATENDENTE consulta).
2. **Catálogo > Grades**: cada grade com os tamanhos na ordem em que aparecem na arara.
3. **Catálogo > Tipos de peça**: rastreio, grade, condição mínima para locação, limiares de
   reavaliação (padrão 10 e 25 usos).
4. **Catálogo > Modelos**: um por desenho de peça.
5. **Catálogo > Variantes**: "Novas variantes" cria todas as combinações de tamanho e cor de um modelo
   de uma vez; a prévia mostra o que já existe.
6. **Catálogo > Kits**: a composição da beca completa (itens obrigatórios e opcionais, quantidade,
   regra de cor, condição mínima).
7. **Almoxarifado > Locais**: a árvore do espaço físico, com os nomes que estão (ou vão estar)
   escritos nas araras e caixas.
8. **Almoxarifado > Fornecedores**: só se for registrar compras com fornecedor.

A importação não cria tipo, modelo, variante nem local: tudo isso precisa existir antes do passo 3.

## 3. Planilha do acervo

Uma planilha por local ou por tipo de peça, salva como CSV (separador `;`, `,` ou tabulação; o
admin aceita o CSV do Excel). Limites por arquivo: 100 itens (linhas agrupadas por variante,
condição e local) e 2000 unidades. Colunas:

| Coluna | Obrigatória | Conteúdo |
|---|---|---|
| `tipo` | sim | Nome do tipo de peça, igual ao do catálogo |
| `modelo` | sim | Nome do modelo |
| `tamanho` | sim | Rótulo do tamanho (`M`, `58`, `Único`) |
| `cor` | sim | Cor da variante |
| `condicao` | não | `Nova`, `Seminova`, `Usada`, `Desgastada` ou `Inservível`. Toda peça de acervo precisa de condição avaliada (RC-02) |
| `quantidade` | não | Padrão 1 |
| `codigo` | não | Código já colado na peça (por unidade). Letras maiúsculas, números e hífen, de 3 a 20 caracteres, sem começar por `B` seguido de 7 ou mais dígitos (formato reservado aos códigos gerados pelo sistema). Vazio: o sistema gera |
| `local` | não | Caminho a partir da raiz, com `>`: `Sala do acervo > Arara A` |
| `custo` | não | Custo unitário em reais (`85,00`) |

Exemplo:

```
tipo;modelo;tamanho;cor;condicao;quantidade;codigo;local;custo
Beca;Beca tradicional de cetim;M;Preto;Usada;1;AC-0500;Sala do acervo > Arara A;
Beca;Beca tradicional de cetim;G;Preto;Seminova;3;;Sala do acervo > Arara A;85,00
Capelo;Capelo tradicional;58;Preto;Usada;40;;Sala do acervo > Prateleira 1 > Caixa 2;12,50
```

## 4. Importação

**Almoxarifado > Entradas > Importar CSV**, com o tipo de entrada **Acervo legado** (peças que já
existiam; compra nova é **Compra**, com fornecedor e custo):

1. Escolher o arquivo, a data de referência e, se a planilha não tiver a coluna `local`, o local
   padrão.
2. Ler a **prévia**: ela não grava nada e lista cada linha com erro e o motivo (tamanho que não
   existe na grade, cor sem variante, local escrito diferente, código já usado).
3. Corrigir a planilha e escolher o arquivo de novo até a prévia ficar sem erro.
4. Importar. A importação é tudo ou nada, e o mesmo arquivo não entra duas vezes (o sistema avisa
   em qual lote ele já entrou).

Guardar os CSVs importados: são o registro da carga.

## 5. Etiquetas

1. **Almoxarifado > Etiquetas**: escolher as peças pelo lote da importação (ou por código) e o modelo
   de folha (A4 com 21, 33 ou 65 etiquetas, ou rolo). Dá para começar numa posição da folha já
   usada.
2. Imprimir **uma folha de teste** em papel comum, sobrepor à folha de etiquetas e conferir o
   alinhamento antes de gastar etiqueta.
3. Testar a leitura: em **Almoxarifado > Movimentação**, ler 5 etiquetas com o leitor USB e com a
   câmera do celular e conferir que cada uma acha a peça certa. Não aplicar movimento nenhum.
4. Imprimir tudo e colar cada etiqueta na peça do código correspondente. Peças por quantidade não
   levam etiqueta individual: identificar a caixa ou a arara pelo local.

## 6. Primeira contagem

Confere a carga contra o físico. Uma contagem por local (uma arara, uma estante) fica mais fácil de
conduzir do que uma contagem do almoxarifado inteiro.

1. **Estoque > Inventários > Nova contagem**, escolhendo o local (os locais de dentro entram junto).
   Deixar a contagem **cega** (padrão): quem conta não vê o número do sistema.
2. Na aba **Por leitura**, ler o código de cada peça por unidade, indicando o local onde ela está.
   Na aba **Por quantidade**, digitar quantas peças de cada variante e condição há em cada local.
3. **Encerrar**. Unidade não lida vira falta; quantidade não contada pode virar zero (o sistema
   pergunta).
4. Na aba **Divergências**, um ADMIN confere faltas, sobras e peças em local diferente. Recontar o
   que parecer erro de contagem (**Reabrir**).
5. **Aprovar** (só ADMIN). A aprovação gera os ajustes de inventário e as transferências de local;
   nada muda no estoque antes dela.

Divergências esperadas na primeira contagem são erros da planilha (peça de outra arara, tamanho
trocado). Muitas divergências num mesmo local indicam que vale conferir a planilha daquele local.

## 7. Conferências finais

1. **Estoque > Painel**: becas completas montáveis e a peça que limita, por tamanho. Conferir com
   uma conta feita à mão para um kit (ponto 6 do `INSTRUCTIONS.md` §5).
2. **Catálogo > Variantes**: estoque mínimo das variantes que importam; os abaixo do mínimo aparecem
   em **Estoque > Alertas**.
3. Conferir o estoque reconstruído pelos movimentos (no servidor, de dentro de `deploy/`):

   ```sh
   docker compose run --rm --no-deps migrar ./node_modules/.bin/tsx prisma/verificar-estoque.ts
   ```

   Saída esperada: `Estoque consistente: N unidades e M movimentos conferidos.`
4. Fazer um backup na hora e o teste de restauro ([README.md](README.md) §6.3): é o primeiro backup
   com o acervo real.
