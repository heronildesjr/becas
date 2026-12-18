#!/usr/bin/env bash
# Processo principal do container: dorme até BACKUP_HORA (fuso do container) e faz o backup, todo
# dia. Uma falha fica no log e no healthcheck (saude.sh); o agendador segue para o dia seguinte.
source /usr/local/bin/comum.sh

HORA=${BACKUP_HORA:-03:00}
[[ $HORA =~ ^([01][0-9]|2[0-3]):[0-5][0-9]$ ]] || falhar "BACKUP_HORA inválida: $HORA (use HH:MM)"
date +%s > /tmp/inicio
# PID 1 do container: sem isto o `docker stop` espera 10 s e mata. Um backup em andamento termina
# antes de o sinal ser tratado, porque o bash só o trata entre comandos.
trap 'registrar "encerrando"; exit 0' TERM INT
registrar "agendado todo dia às $HORA ($TZ)"

while true; do
  agora=$(date +%s)
  alvo=$(date -d "today $HORA" +%s)
  (( alvo > agora )) || alvo=$(date -d "tomorrow $HORA" +%s)
  sleep $(( alvo - agora )) &
  wait $!
  fazer-backup.sh || registrar "ERRO: backup falhou, nova tentativa no próximo horário" >&2
done
