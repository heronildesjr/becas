#!/usr/bin/env bash
# Saudável se houve backup bem-sucedido nas últimas 26 horas, ou se o container subiu há menos de
# 26 horas e ainda não chegou a hora do primeiro. `docker ps` mostra "unhealthy" quando o backup falha.
source /usr/local/bin/comum.sh

limite=$(( $(date +%s) - 26 * 3600 ))
if [[ -f $ESTADO_OK ]] && (( $(cat "$ESTADO_OK") >= limite )); then exit 0; fi
if [[ -f /tmp/inicio ]] && (( $(cat /tmp/inicio) >= limite )); then exit 0; fi
echo "nenhum backup bem-sucedido nas últimas 26 horas"
exit 1
