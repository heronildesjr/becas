# Deploy do gestao-becas (almoxarifado, v1)

Runbook de produção. Quem executa é o humano, no servidor; nada aqui foi aplicado em servidor
nenhum. O pacote foi ensaiado localmente (seção 10). Roteiro da carga do acervo real:
[CARGA-INICIAL.md](CARGA-INICIAL.md).

## 1. O que sobe

```
internet ── Caddy de borda (já existe no servidor; só ganha um bloco de site)
                │  rede externa becas_borda   ou   127.0.0.1:WEB_PORTA
                ▼
  ┌──────────── projeto Compose "becas" (rede própria "interna") ─────────────┐
  │ web      Caddy interno: admin estático e /api → api                       │
  │ api      NestJS (porta 4710, só na rede interna)                          │
  │ migrar   roda `prisma migrate deploy` e termina; a api só sobe depois     │
  │ postgres Postgres 16 (volume becas_pgdata)                                │
  │ minio    fotos (volume becas_miniodata)                                   │
  │ backup   backup diário cifrado de banco e fotos (pasta BACKUP_PASTA)      │
  └───────────────────────────────────────────────────────────────────────────┘
```

- Nenhuma porta publicada no host na variante de rede; na variante de loopback, só
  `127.0.0.1:WEB_PORTA` (D-118).
- Nada é compartilhado com outro sistema do servidor: containers, rede, volumes, banco, bucket e
  segredos são só deste projeto (CONTEXT §0, D-015). Redis fica de fora até a fase que usar filas
  (D-119).
- Logs: `json-file` com rotação (5 arquivos de 10 MB por container). A API escreve no stdout; o
  Caddy interno grava o acesso em JSON.
- Healthchecks: `postgres` (`pg_isready`), `minio` (`mc ready`), `api` (`/api/health/ready`, que
  consulta o banco), `web` (`/saude`) e `backup` (houve backup bem-sucedido nas últimas 26 horas).

Memória estimada: de 500 a 700 MB no total (Postgres, MinIO e API respondem pela maior parte).

## 2. Antes do primeiro deploy

1. Responder o [INVENTARIO.md](INVENTARIO.md): RAM livre, versão do Docker Compose (2.24 ou mais),
   e principalmente **se o Caddy de borda roda em container ou no host**.
2. Definir o domínio do sistema e apontar o DNS para o servidor.
3. Escolher como a borda alcança o container `web`:

   | Caddy de borda | COMPOSE_FILE no `deploy/.env` | O que o humano faz fora deste projeto |
   |---|---|---|
   | Em container | `compose.prod.yml:compose.borda-rede.yml` | `docker network create becas_borda` e ligar o container do Caddy a essa rede. O jeito durável é declarar a rede como `external` no Compose do Caddy; `docker network connect becas_borda <caddy>` funciona, mas se perde quando o container do Caddy é recriado. No snippet: `reverse_proxy becas-web:80` |
   | No host (systemd) | `compose.prod.yml:compose.borda-loopback.yml` | Nada além do snippet. No snippet: `reverse_proxy 127.0.0.1:4720` (a `WEB_PORTA`) |

   As duas mexem no Caddy de borda, que é compartilhado: é ação humana (INSTRUCTIONS §1.6).
4. Gerar o par de chaves do backup **fora do servidor** (seção 6.1). Só a chave pública vai para o
   servidor.
5. Ter um destino para a cópia do backup fora do servidor (bucket S3 compatível, por exemplo). Sem
   ele o sistema funciona, mas o log avisa a cada backup que a cópia ficou só no servidor.

## 3. Primeiro deploy

Todos os comandos rodam de dentro de `deploy/`. Exemplo com o repositório em `/opt/becas`.

```sh
git clone https://github.com/heronildesjr/becas.git /opt/becas
cd /opt/becas/deploy
cp producao.env.example .env
chmod 600 .env
```

Preencher o `.env`:

```sh
openssl rand -hex 32   # um por segredo: POSTGRES_PASSWORD, JWT_EQUIPE_SECRET,
                       # ARQUIVOS_URL_SECRET, MINIO_ROOT_PASSWORD
```

- `COMPOSE_FILE` conforme a seção 2.
- `BACKUP_AGE_DESTINATARIO`: a chave pública do age (começa com `age1`).
- `BACKUP_DESTINO` e o arquivo `rclone.env` (copiar de `rclone.env.example`, `chmod 600`).
- Guardar uma cópia do `.env` preenchido num cofre fora do servidor: sem ele, um restauro em outro
  servidor precisa de segredos novos (seção 6.5).

Construir e subir, com a versão marcada pelo commit:

```sh
sed -i "s/^BECAS_VERSAO=.*/BECAS_VERSAO=$(git rev-parse --short HEAD)/" .env
docker compose build
docker compose up -d --wait
docker compose ps
```

`up --wait` só volta quando todos os serviços estão saudáveis; o `migrar` aparece como `exited (0)`.

Criar o primeiro ADMIN (a senha é lida do teclado e não fica no histórico):

```sh
read -rp 'Nome: ' NOME; read -rp 'E-mail: ' EMAIL; read -rsp 'Senha (10+): ' SENHA; echo
docker compose run --rm --no-deps \
  -e SEED_ADMIN_NOME="$NOME" -e SEED_ADMIN_EMAIL="$EMAIL" -e SEED_ADMIN_SENHA="$SENHA" \
  migrar ./node_modules/.bin/tsx prisma/seed.ts
unset SENHA
```

Saída esperada: `ADMIN inicial criado.` Os dados de exemplo não entram: os `SEED_*_EXEMPLO` ficam
desligados e os de almoxarifado e estoque recusam rodar em produção.

Aplicar o bloco do Caddy de borda: copiar [caddy/becas.caddy](caddy/becas.caddy), trocar o domínio,
deixar a linha de `reverse_proxy` da variante escolhida e recarregar o Caddy de borda do jeito que
ele já é recarregado no servidor.

Conferir:

```sh
curl -fsS https://DOMINIO/api/health/ready     # {"status":"ok","db":"ok"}
docker compose exec backup fazer-backup.sh     # primeiro backup, já com a cópia externa
```

Entrar no admin com o ADMIN criado, trocar a senha se ela foi digitada em lugar compartilhado e
seguir para a [carga inicial](CARGA-INICIAL.md). Depois, fazer o teste de restauro da seção 6.3.

## 4. Nova versão

```sh
cd /opt/becas/deploy
grep ^BECAS_VERSAO .env                         # anotar a versão atual (para o rollback)
docker compose exec backup fazer-backup.sh      # backup imediatamente antes
git pull
git diff --stat <versao-atual>..HEAD -- ../apps/api/prisma/migrations   # há migration nova?
sed -i "s/^BECAS_VERSAO=.*/BECAS_VERSAO=$(git rev-parse --short HEAD)/" .env
docker compose build
docker compose run --rm migrar      # migrations com a imagem nova; a API antiga segue no ar
docker compose up -d --wait         # só se o passo anterior terminou sem erro
```

Rodar o `migrar` sozinho antes é de propósito: no ensaio, um `up` com migration falhando já tinha
removido a API antiga e deixado o sistema fora do ar. Com o passo separado, a falha para ali e a
versão antiga continua atendendo. Nesse caso, voltar o `BECAS_VERSAO` no `.env` e investigar a
saída do `migrar`.

Limpeza de imagens antigas (manter as três últimas versões para rollback):
`docker image ls becas-api` e `docker image rm becas-api:<tag> becas-web:<tag> becas-backup:<tag>`.

## 5. Rollback

1. **A versão nova não trouxe migration** (o `git diff` da seção 4 veio vazio): voltar a tag.

   ```sh
   sed -i "s/^BECAS_VERSAO=.*/BECAS_VERSAO=<versao-anterior>/" .env
   git checkout <versao-anterior>     # mantém os arquivos de deploy/ coerentes com a imagem
   docker compose up -d --wait
   ```

   Depois de corrigida a versão nova, `git checkout main` antes do próximo `git pull`.

2. **Trouxe migration**: as migrations só andam para frente, e o código antigo pode não funcionar
   no schema novo. Voltar a tag e restaurar o backup feito antes do deploy (seção 6.4). O que foi
   gravado entre o backup e o rollback se perde: por isso o backup é feito imediatamente antes.

## 6. Backup e restauro

### 6.1 Como funciona

- Todo dia em `BACKUP_HORA` (fuso `America/Fortaleza`) o container `backup` gera
  `becas-AAAAMMDD-HHMMSS.tar.age` em `BACKUP_PASTA`, com:
  - `banco.dump`: `pg_dump` em formato custom;
  - `fotos/`: cópia do bucket do MinIO (o banco aponta para elas);
  - `linhas.txt` e `manifesto.txt`: linhas de cada tabela e número de fotos, usados para conferir o
    restauro.
- O arquivo é cifrado com [age](https://age-encryption.org) para a chave pública. A chave privada
  **não fica no servidor**: quem invadir o servidor não lê os backups.
- Retenção: `BACKUP_RETENCAO_DIAS` no servidor (padrão 14) e `BACKUP_DESTINO_RETENCAO_DIAS` no
  destino externo (padrão 60).
- Falha de backup aparece em `docker compose logs backup` e deixa o container `unhealthy` em
  `docker compose ps`.

Gerar as chaves numa máquina de confiança, não no servidor, com o
[age](https://github.com/FiloSottile/age#installation) instalado (`apt install age`,
`brew install age` ou `winget install FiloSottile.age`):

```sh
age-keygen -o chave-age.txt
grep 'public key' chave-age.txt     # o valor age1... vai para BACKUP_AGE_DESTINATARIO
```

Guardar `chave-age.txt` em dois lugares seguros (gerenciador de senhas e mídia offline). Perder a
chave privada é perder todos os backups. Para mais de uma pessoa poder restaurar, gere uma chave
para cada uma e ponha todas as públicas em `BACKUP_AGE_DESTINATARIO`, separadas por espaço.

### 6.2 Comandos do dia a dia

```sh
docker compose exec backup fazer-backup.sh   # backup agora
ls -lh backups/                               # arquivos locais
docker compose logs --tail 50 backup          # histórico
```

### 6.3 Teste de restauro (mensal, e logo depois do primeiro deploy)

Copiar a chave privada para o servidor só durante o teste e apagar em seguida:

```sh
docker compose run --rm --no-deps -v /root/chave-age.txt:/chave/chave-age.txt:ro \
  backup testar-restauro.sh            # o último backup; ou: testar-restauro.sh <arquivo>
shred -u /root/chave-age.txt
```

O teste decifra, restaura num banco à parte (`becas_restauro_teste`), confere as linhas de todas as
tabelas e o número de fotos contra o manifesto e apaga o banco de teste. Produção não é tocada.
Com `--manter`, o banco fica para inspeção, e dá para conferir também o estoque reconstruído pelos
movimentos:

```sh
docker compose run --rm --no-deps -e DATABASE_URL="postgresql://becas:<POSTGRES_PASSWORD>@postgres:5432/becas_restauro_teste" \
  migrar ./node_modules/.bin/tsx prisma/verificar-estoque.ts
docker compose exec postgres psql -U becas -d postgres -c 'DROP DATABASE becas_restauro_teste'
```

### 6.4 Restaurar a produção (rollback com migration, perda de dados)

```sh
docker compose stop api web
docker compose run --rm --no-deps -v /root/chave-age.txt:/chave/chave-age.txt:ro \
  backup restaurar.sh <arquivo.tar.age | ultimo> --producao --fotos
docker compose up -d --wait
shred -u /root/chave-age.txt
```

O que o `restaurar.sh --producao` faz, nesta ordem: restaura num banco novo, confere as linhas, e só
então renomeia o banco atual para `becas_antes_<data>` e o restaurado para `becas`. Nada é apagado:
depois de conferir o sistema, apagar o antigo com o comando que o script imprime. `--fotos` copia as
fotos do backup de volta para o bucket sem apagar as que já estão lá.

### 6.5 Servidor perdido (restauro em outro servidor)

1. Docker e Docker Compose instalados; repositório clonado na versão que estava em produção.
2. `deploy/.env` recuperado do cofre (seção 3). Sem ele: gerar segredos novos. A consequência é só
   operacional: todos precisam entrar de novo e links de foto antigos expiram.
3. `docker compose up -d --wait` (sobe com o banco vazio e migrado).
4. Trazer o último `.tar.age` do destino externo para `deploy/backups/` (por exemplo
   `docker compose run --rm --no-deps backup rclone copy <BACKUP_DESTINO>/<arquivo> /backups`).
5. Seção 6.4 com o arquivo trazido.

## 7. Operação

| Para | Comando (de dentro de `deploy/`) |
|---|---|
| Estado dos serviços | `docker compose ps` |
| Logs da API | `docker compose logs -f --tail 100 api` |
| Acessos (Caddy interno) | `docker compose logs -f --tail 100 web` |
| Conferir o estoque (movimentos x projeção) | `docker compose run --rm --no-deps migrar ./node_modules/.bin/tsx prisma/verificar-estoque.ts` |
| Console do banco | `docker compose exec postgres psql -U becas -d becas` |
| Reiniciar a API | `docker compose restart api` |
| Parar tudo (dados ficam nos volumes) | `docker compose down` |

Nunca rodar `docker compose down -v` em produção: `-v` apaga os volumes do banco e das fotos.

Atualizar o Postgres: versões menores (16.x) vêm com `docker compose pull postgres` e
`docker compose up -d --wait`. Trocar a versão maior (17) exige dump e restauro, e a imagem do
backup tem de acompanhar (`backup/Dockerfile`).

## 8. Variáveis

As de produção estão comentadas em [producao.env.example](producao.env.example). A API recusa subir
sem `JWT_EQUIPE_SECRET` e `ARQUIVOS_URL_SECRET` com 32 ou mais caracteres e sem as credenciais do
armazenamento. `TRUST_PROXY` é fixo em 2 no Compose (Caddy de borda e Caddy interno) e não deve ser
mudado: a API usa o IP do cliente no limite de tentativas de login (D-118).

## 9. Arquivos

| Arquivo | Para quê |
|---|---|
| `Dockerfile` | Imagens `api` (também roda migrations, criação do ADMIN e conferência do estoque) e `web` |
| `web/Caddyfile` | Caddy interno do container `web` |
| `compose.prod.yml` | Serviços de produção |
| `compose.borda-rede.yml`, `compose.borda-loopback.yml` | Como a borda alcança o `web` (seção 2) |
| `caddy/becas.caddy` | Bloco de site para o Caddy de borda |
| `backup/` | Imagem e scripts de backup, restauro e teste de restauro |
| `producao.env.example`, `rclone.env.example` | Modelos do `.env` e do remoto externo |
| `compose.dev.yml`, `dev/` | Infra de desenvolvimento (não usar em produção) |
| `INVENTARIO.md` | Roteiro do inventário do servidor |

## 10. O que foi ensaiado (local, 18/12/2026) e o que não foi

Ensaiado com o projeto Compose `becas-ensaio` (para não tocar no `becas` de desenvolvimento), num
Caddy de borda de teste ligado à rede externa:

- build das três imagens; `up --wait` com banco vazio: migrations aplicadas, todos saudáveis;
- criação do ADMIN pela imagem; login, refresh com `Origin` do mesmo host (200) e de outro host
  (403) pela cadeia borda, Caddy interno e API;
- IP do cliente: medido com o mesmo Express e `trust proxy 2` atrás da mesma cadeia, a API lê o IP
  do cliente, e um `X-Forwarded-For` forjado pelo cliente é descartado pela borda;
- variante de loopback: `web` publicado só em `127.0.0.1`, saúde e rotas do SPA respondendo;
- backup com dados de exemplo (23 tabelas, 2 fotos), arquivo cifrado (cabeçalho do age), cópia
  para um remoto do rclone, healthcheck do backup;
- teste de restauro sem a chave (recusa) e com a chave (linhas e fotos conferidas);
- atualização com migration falhando: `up` direto derrubou a API antiga (borda em 502); com o
  `migrar` rodado antes, a falha parou ali e a API antiga seguiu respondendo (seção 4);
- desastre: `down -v` do ensaio, stack novo vazio, `restaurar.sh --producao --fotos`, linhas iguais
  às de antes (157 movimentos, 52 unidades, 2 arquivos), `verificar-estoque` consistente, login com
  o ADMIN do backup e foto restaurada servida pela API.

Não ensaiado: o servidor real, o Caddy de borda real com TLS e domínio, um remoto externo real
(S3 ou outro) e o tempo do backup com o acervo real.
