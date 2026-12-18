# Contrato da API da F5 (disponibilidade)

Prefixo `/api`. Erros no formato de sempre (`{statusCode, code, message, details?}`). Só leitura por HTTP nesta fase (D-126): reservar, confirmar e liberar são métodos do `DisponibilidadeService`, consumidos pelos pedidos (F6) e pelo portal (F8).

## `GET /disponibilidade` (A, M, T)

Query:

| Campo | Regra |
|---|---|
| `varianteId` | uuid de variante existente (senão 400 `varianteId`) |
| `retirada` | `AAAA-MM-DD`, de hoje (fuso `America/Fortaleza`) até hoje + 730 dias |
| `devolucao` | `AAAA-MM-DD`, igual ou depois da retirada, no máximo 90 dias depois |
| `condicaoMinima` | opcional; a efetiva é a mais exigente entre ela e a do tipo |

Resposta 200:

```
{
  "variante": { "id": "<uuid>", "rotulo": "Beca tradicional · M · Preto", "ativa": true },
  "condicaoMinima": "USADA",
  "periodo": { "retirada": "2027-02-10", "devolucao": "2027-02-12",
               "inicio": "2027-02-09", "fim": "2027-02-14" },
  "capacidade": 6,
  "livre": 2,
  "dias": [ { "data": "2027-02-09", "livre": 3 }, ..., { "data": "2027-02-14", "livre": 4 } ]
}
```

- `periodo.inicio` e `periodo.fim`: o bloqueio que uma reserva nessas datas teria (buffers atuais do tipo, RN-02), dias inclusivos.
- `capacidade`: peças da variante em condição que atende a mínima efetiva e em status não impeditivo (RN-03). Variante, modelo ou tipo inativos: 0.
- `dias[].livre`: quanto uma reserva nova com essa exigência ainda cabe naquele dia (D-128); `livre` é o menor deles, o que de fato dá para reservar no período.
- Reservas expiradas (hold) não contam; nada é gravado (consulta não é negativa, RN-09).

Erros: 400 `varianteId`, `retirada`, `devolucao`, `condicaoMinima`; 401; 403 para papel sem leitura.

## `GET /estoque/montaveis?data=AAAA-MM-DD` (o mesmo papel do painel)

Novo parâmetro opcional `data` (de hoje até hoje + 730). Com ele, cada cor ganha `recortes.DATA`, no mesmo formato de `AGORA` e `ACERVO`: as peças livres naquele dia, descontadas as reservas ativas que bloqueiam o dia (com buffers), respeitando a condição mínima de cada item do kit. Sem `data`, a resposta não muda.

## Service (para a F6 e a F8)

```
reservar(itens: { varianteId, qtd, retirada, devolucao, condicaoMinima? }[],
         contexto: { origemRef: string, usuarioId?: string, holdMinutos?: number })
  -> { ok: true, reservas: Reserva[] } | { ok: false, recusas: { indice, varianteId, dia, livre }[] }
reservarOuFalhar(...)   -> Reserva[]   (409 CONFLITO, details itens.N.qtd)
confirmar(reservaIds, contexto) -> mesmo resultado de reservar
liberar(reservaIds, { usuarioId?, motivo })
consultar(query) -> a resposta do GET
```
