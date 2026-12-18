#!/usr/bin/env bash
# Funções comuns aos scripts de backup. Carregado com `source`.
set -euo pipefail

PASTA_BACKUPS=${PASTA_BACKUPS:-/backups}
ESTADO_OK="$PASTA_BACKUPS/.ultimo-ok"

registrar() {
  printf '%s backup: %s\n' "$(date '+%Y-%m-%dT%H:%M:%S%z')" "$*"
}

falhar() {
  registrar "ERRO: $*" >&2
  exit 1
}

# Linhas de cada tabela do schema public, uma por linha: "<tabela> <linhas>", em ordem alfabética.
contar_linhas() {
  local banco=$1
  psql -d "$banco" -At -v ON_ERROR_STOP=1 -c "
    SELECT t || ' ' || (xpath('/row/c/text()',
             query_to_xml(format('SELECT count(*) AS c FROM public.%I', t), false, true, '')))[1]::text
      FROM (SELECT tablename AS t FROM pg_tables WHERE schemaname = 'public') x
     ORDER BY t"
}

# Último arquivo de backup da pasta local (vazio se não houver).
ultimo_backup() {
  find "$PASTA_BACKUPS" -maxdepth 1 -name 'becas-*.tar.age' -type f -printf '%f\n' 2>/dev/null \
    | sort | tail -n 1
}
