# Contrato da API na F0 (como implementado no lote B)

Complementa o §5 de `F0.md` com o que de fato saiu do código. Base de consumo do admin (lote D).

## Erro
Toda rota: `{statusCode, code, message, details?}`. `details` = `[{path, message}]`, `path` string com pontos (ex.: `senhaAtual`).
Códigos: `VALIDACAO`, `CREDENCIAIS_INVALIDAS`, `NAO_AUTENTICADO`, `SEM_PERMISSAO`, `NAO_ENCONTRADO`, `CONFLITO`, `REFRESH_REPETIDO`, `MUITAS_TENTATIVAS`, `ERRO_INTERNO`.
`/health/ready` indisponível: 503 `{statusCode:503, code:'ERRO_INTERNO', message:'Serviço indisponível'}`.

## Auth (realm equipe)
| Rota | Entrada | Sucesso | Falhas |
|---|---|---|---|
| `POST /api/auth/login` | `{email, senha}` | 200 `{accessToken, usuario:{id,nome,email,papel}}` + cookie `becas_rt` | 401 `CREDENCIAIS_INVALIDAS` ("E-mail ou senha inválidos", também para inativo); 400 `VALIDACAO`; 429 `MUITAS_TENTATIVAS` (5/min por IP) |
| `POST /api/auth/refresh` | cookie | 200 igual ao login + cookie novo | 401 `NAO_AUTENTICADO` (limpa o cookie); 401 `REFRESH_REPETIDO` (até 10 s após rotação: tentar de novo, cookie mantido); 403 `SEM_PERMISSAO` se `Origin` diferente do host; 30/min |
| `POST /api/auth/logout` | cookie | 204, idempotente, revoga a família e limpa o cookie | confere `Origin` |
| `GET /api/auth/me` | Bearer | 200 `{id,nome,email,papel}` sem envelope | 401 |
| `POST /api/auth/senha` | Bearer, `{senhaAtual, novaSenha}` | 200 `{accessToken, usuario}` + cookie novo; revoga as outras sessões | senha atual errada: **400** `VALIDACAO` com `details:[{path:'senhaAtual', message:'Senha atual incorreta'}]` (não 401, para o cliente não tentar renovar) |

Cookie `becas_rt`: `HttpOnly; SameSite=Strict; Path=/api/auth; Max-Age` em segundos; `Secure` conforme `COOKIE_SECURE` (false em dev). Access token HS256, 15 min, guardado só em memória.

Proxy do Vite em dev: **sem `changeOrigin`** (o Host precisa chegar intacto, senão refresh e logout dão 403).

Guard: usuário e papel lidos do banco a cada requisição; desativado ou removido = 401 na hora; sem token = 401 `NAO_AUTENTICADO`; papel insuficiente = 403 `SEM_PERMISSAO`.

## Usuários (só ADMIN)
- `GET /api/usuarios?page&pageSize&q&sort&order&papel&ativo` devolve `{data, meta:{page,pageSize,total,totalPages}}`. `sort` em `nome|email|papel|criadoEm` (padrão `nome`; outro dá 400); `ativo` `'true'|'false'`; `q` sem diferenciar maiúsculas, em nome e e-mail. Item: `{id,nome,email,papel,ativo,ultimoLoginEm|null,criadoEm}` com datas ISO.
- `POST /api/usuarios` devolve 201 `Usuario`; e-mail repetido dá 409 `CONFLITO`.
- `PATCH /api/usuarios/:id` devolve `Usuario`. Desativar ou rebaixar a si mesmo ou o último ADMIN ativo dá 409; id inexistente dá 404; id não UUID dá 400; desativar revoga as sessões.
- `POST /api/usuarios/:id/senha` com `{novaSenha}` dá 204 e revoga as sessões.
- `senhaHash` nunca sai.
