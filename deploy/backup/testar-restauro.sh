#!/usr/bin/env bash
# Teste de restauro: restaura um backup (padrão: o último) num banco de teste, confere linhas e fotos
# contra o manifesto e apaga o banco de teste. Produção intocada. Use --manter para inspecionar.
# Uso: testar-restauro.sh [arquivo | ultimo] [--manter]
source /usr/local/bin/comum.sh

arquivo=${1:-ultimo}
manter=false
[[ ${2:-} == --manter || ${1:-} == --manter ]] && manter=true
[[ $arquivo == --manter ]] && arquivo=ultimo

BANCO_TESTE=becas_restauro_teste
restaurar.sh "$arquivo" --banco "$BANCO_TESTE"
if $manter; then
  registrar "teste de restauro OK; banco $BANCO_TESTE mantido para inspeção"
else
  psql -d postgres -q -v ON_ERROR_STOP=1 -c "DROP DATABASE \"$BANCO_TESTE\""
  registrar "teste de restauro OK; banco de teste apagado"
fi
