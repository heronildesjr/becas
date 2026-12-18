#!/usr/bin/env bash
# Restaura um backup. Precisa da chave privada do age, que NÃO fica no servidor: monte-a só na hora,
# por exemplo  -v /caminho/chave-age.txt:/chave/chave-age.txt:ro  (ver deploy/README.md §6).
#
# Uso: restaurar.sh <arquivo.tar.age | ultimo> [--banco NOME] [--producao] [--fotos]
#   sem opções   restaura num banco novo, becas_restauro_<data>, e confere as linhas com o backup;
#                o banco de produção não é tocado
#   --banco NOME restaura no banco NOME (apagado e recriado; nunca o de produção)
#   --producao   depois de restaurar e conferir, troca o banco de produção pelo restaurado. O atual
#                é renomeado para becas_antes_<data> (nada é apagado). Exige api e web paradas.
#   --fotos      copia as fotos do backup de volta para o bucket (só acrescenta, não apaga nada)
source /usr/local/bin/comum.sh

CHAVE=${BACKUP_AGE_CHAVE:-/chave/chave-age.txt}
PRODUCAO=$PGDATABASE

arquivo=${1:-}
[[ -n $arquivo ]] || falhar "informe o arquivo (ou 'ultimo'). Uso: restaurar.sh <arquivo> [--banco NOME] [--producao] [--fotos]"
shift
banco="" ; trocar_producao=false ; fotos=false
while (( $# > 0 )); do
  case $1 in
    --banco) banco=${2:?--banco precisa de um nome}; shift 2 ;;
    --producao) trocar_producao=true; shift ;;
    --fotos) fotos=true; shift ;;
    *) falhar "opção desconhecida: $1" ;;
  esac
done

[[ $arquivo == ultimo ]] && arquivo=$(ultimo_backup)
[[ -n $arquivo ]] || falhar "nenhum backup em $PASTA_BACKUPS"
[[ $arquivo == */* ]] || arquivo="$PASTA_BACKUPS/$arquivo"
[[ -f $arquivo ]] || falhar "arquivo não encontrado: $arquivo"
[[ -f $CHAVE ]] || falhar "chave privada do age não encontrada em $CHAVE (monte-a só para restaurar)"

carimbo=$(date +%Y%m%d_%H%M%S)
[[ -n $banco ]] || banco="becas_restauro_$carimbo"
[[ $banco =~ ^[a-z_][a-z0-9_]*$ ]] || falhar "nome de banco inválido: $banco"
[[ $banco != "$PRODUCAO" ]] || falhar "não restaure por cima de $PRODUCAO; use --producao, que troca com segurança"

trabalho=$(mktemp -d "$PASTA_BACKUPS/.restauro.XXXXXX")
trap 'rm -rf "$trabalho"' EXIT

registrar "decifrando $(basename "$arquivo")"
age -d -i "$CHAVE" "$arquivo" | tar -C "$trabalho" -xf -
[[ -f $trabalho/banco.dump && -f $trabalho/linhas.txt ]] || falhar "backup incompleto: falta banco.dump ou linhas.txt"

registrar "restaurando no banco $banco"
psql -d postgres -v ON_ERROR_STOP=1 -q -c "DROP DATABASE IF EXISTS \"$banco\"" -c "CREATE DATABASE \"$banco\""
pg_restore --no-owner --no-privileges --exit-on-error --single-transaction -d "$banco" "$trabalho/banco.dump"

contar_linhas "$banco" > "$trabalho/linhas-restauradas.txt"
if ! diff -u "$trabalho/linhas.txt" "$trabalho/linhas-restauradas.txt"; then
  falhar "linhas restauradas diferem das do backup (diferença acima); o banco $banco ficou para análise"
fi
registrar "conferido: $(grep -c . "$trabalho/linhas.txt") tabelas com as mesmas linhas do backup ($(paste -sd' ' "$trabalho/manifesto.txt"))"

fotos_backup=$(sed -n 's/^fotos=//p' "$trabalho/manifesto.txt")
fotos_extraidas=$(find "$trabalho/fotos" -type f 2>/dev/null | wc -l)
[[ $fotos_backup == "$fotos_extraidas" ]] || falhar "fotos: o manifesto diz $fotos_backup, o arquivo tem $fotos_extraidas"
registrar "fotos no backup: $fotos_extraidas"

if $fotos; then
  rclone copy --quiet "$trabalho/fotos" "minio:$S3_BUCKET"
  registrar "fotos copiadas para o bucket $S3_BUCKET"
fi

if $trocar_producao; then
  conexoes=$(psql -d postgres -At -c "SELECT count(*) FROM pg_stat_activity WHERE datname = '$PRODUCAO' AND pid <> pg_backend_pid()")
  (( conexoes == 0 )) || falhar "há $conexoes conexões em $PRODUCAO: pare api e web (docker compose stop api web) e rode de novo"
  antigo="becas_antes_$carimbo"
  psql -d postgres -v ON_ERROR_STOP=1 -q \
    -c "ALTER DATABASE \"$PRODUCAO\" RENAME TO \"$antigo\"" \
    -c "ALTER DATABASE \"$banco\" RENAME TO \"$PRODUCAO\""
  registrar "produção trocada: $PRODUCAO agora é o restaurado; o anterior ficou como $antigo"
  registrar "depois de conferir, apague o anterior: psql -d postgres -c 'DROP DATABASE \"$antigo\"'"
else
  registrar "pronto: banco $banco restaurado e conferido (produção intocada)"
fi
