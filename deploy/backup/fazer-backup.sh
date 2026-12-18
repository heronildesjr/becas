#!/usr/bin/env bash
# Gera um backup agora: banco (pg_dump formato custom) e fotos (bucket do MinIO), num único .tar
# cifrado com age para a(s) chave(s) pública(s) de BACKUP_AGE_DESTINATARIO (separadas por espaço).
# Depois aplica a retenção local e, se BACKUP_DESTINO estiver definido, copia para fora do servidor.
source /usr/local/bin/comum.sh

: "${BACKUP_AGE_DESTINATARIO:?defina BACKUP_AGE_DESTINATARIO}"
: "${S3_BUCKET:?defina S3_BUCKET}"
RETENCAO=${BACKUP_RETENCAO_DIAS:-14}
RETENCAO_DESTINO=${BACKUP_DESTINO_RETENCAO_DIAS:-60}

destinatarios=()
for chave in $BACKUP_AGE_DESTINATARIO; do destinatarios+=(-r "$chave"); done

carimbo=$(date +%Y%m%d-%H%M%S)
nome="becas-$carimbo.tar.age"
trabalho=$(mktemp -d "$PASTA_BACKUPS/.trabalho.XXXXXX")
trap 'rm -rf "$trabalho" "$PASTA_BACKUPS/$nome.parcial"' EXIT

registrar "iniciando $nome"
pg_dump --format=custom --no-owner --no-privileges --file "$trabalho/banco.dump"
mkdir -p "$trabalho/fotos"
rclone copy --quiet "minio:$S3_BUCKET" "$trabalho/fotos"

{
  echo "gerado_em=$(date --iso-8601=seconds)"
  echo "servidor_pg=$(psql -At -c 'SHOW server_version')"
  echo "fotos=$(find "$trabalho/fotos" -type f | wc -l)"
} > "$trabalho/manifesto.txt"
contar_linhas "$PGDATABASE" > "$trabalho/linhas.txt"

tar -C "$trabalho" -cf - . | age "${destinatarios[@]}" > "$PASTA_BACKUPS/$nome.parcial"
mv "$PASTA_BACKUPS/$nome.parcial" "$PASTA_BACKUPS/$nome"
tamanho=$(du -h "$PASTA_BACKUPS/$nome" | cut -f1)
registrar "gravado $nome ($tamanho, $(grep -c . "$trabalho/linhas.txt") tabelas, $(sed -n 's/^fotos=//p' "$trabalho/manifesto.txt") fotos)"

find "$PASTA_BACKUPS" -maxdepth 1 -name 'becas-*.tar.age' -type f -mtime "+$RETENCAO" -print -delete \
  | sed 's/^/removido pela retenção local: /'

if [[ -n "${BACKUP_DESTINO:-}" ]]; then
  rclone copy --quiet "$PASTA_BACKUPS/$nome" "$BACKUP_DESTINO"
  rclone delete --quiet --min-age "${RETENCAO_DESTINO}d" --include 'becas-*.tar.age' "$BACKUP_DESTINO"
  registrar "copiado para fora do servidor ($BACKUP_DESTINO)"
else
  registrar "AVISO: BACKUP_DESTINO vazio, o backup ficou só neste servidor"
fi

date +%s > "$ESTADO_OK"
registrar "concluído $nome"
