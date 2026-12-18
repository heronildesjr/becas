# Inventário do servidor (roteiro para o humano)

Objetivo: levantar o que o servidor já tem, sem alterar nada, para planejar o deploy (F4). Este
roteiro é só de comandos; quem tem acesso SSH roda e cola as saídas nos campos em branco.

## 1. Aviso

- Somente leitura: nenhum comando abaixo altera o servidor.
- Não cole segredos. Revise cada saída antes de colar.
- Não rode `docker inspect` com `.Config.Env` e não faça `cat` de arquivos `.env`.

## 2. Sistema

```
uname -a
cat /etc/os-release
nproc
free -h
df -h
uptime
```

Saída:

```
(colar aqui)
```

## 3. Docker

```
docker version
docker compose version
docker compose ls
docker ps --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}'
docker stats --no-stream --format 'table {{.Name}}\t{{.MemUsage}}\t{{.CPUPerc}}'
docker network ls
docker volume ls
docker system df
```

Saída:

```
(colar aqui)
```

## 4. Caddy

```
docker ps --filter name=caddy
systemctl status caddy --no-pager
docker inspect <caddy> --format '{{json .Mounts}}'
docker inspect <caddy> --format '{{json .NetworkSettings.Networks}}'
grep -nE '^\S.*\{\s*$|^\s*import |reverse_proxy' <Caddyfile>
```

Use `systemctl` só se o Caddy for serviço do host; use `docker inspect` só se for container. Do
Caddyfile, extraia apenas a estrutura (o `grep` acima) e revise antes de colar.

Saída:

```
(colar aqui)
```

## 5. Portas

```
ss -tlnp
```

Saída:

```
(colar aqui)
```

## 6. Conclusões (preencher depois das saídas)

| Pergunta | Resposta |
|---|---|
| A RAM livre comporta cerca de 500 MB extras? | |
| O Caddy roda em container ou no host? | |
| Em qual rede o Caddy alcança os backends? | |
| Já existe um projeto Compose chamado `becas`? | |

## 7. Pergunta que a F4 precisa ver respondida

Como o Caddy vai alcançar `becas-api` e `becas-admin` sem nenhuma porta publicada no host?

- Se o Caddy roda em container: é preciso uma rede externa compartilhada entre o Caddy e os
  containers do Becas. Isso muda algo existente no servidor, portanto é ação humana.
- Se o Caddy roda no host: os backends podem escutar só em loopback (`127.0.0.1`) e o Caddy os
  alcança por lá.

Resposta:

```
(escrever aqui)
```

Resposta da F4: as duas situações estão prontas no pacote de produção. A escolha é uma linha
(`COMPOSE_FILE`) no `deploy/.env`; ver `deploy/README.md` §2 e a D-118.
