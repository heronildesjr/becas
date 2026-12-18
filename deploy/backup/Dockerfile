# Backup do gestao-becas: pg_dump (mesma imagem-base do servidor, postgres:16-trixie), rclone
# (fotos do MinIO e cópia fora do servidor) e age (cifra com chave pública: o servidor não guarda
# nada que decifre).
FROM postgres:16-trixie
RUN apt-get update \
 && apt-get install -y --no-install-recommends age rclone ca-certificates \
 && rm -rf /var/lib/apt/lists/*
COPY --chmod=0755 comum.sh fazer-backup.sh agendador.sh restaurar.sh testar-restauro.sh saude.sh /usr/local/bin/
ENV TZ=America/Fortaleza
HEALTHCHECK --interval=5m --timeout=10s --start-period=1m CMD ["saude.sh"]
ENTRYPOINT []
CMD ["agendador.sh"]
