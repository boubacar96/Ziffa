#!/usr/bin/env bash
#
# Sauvegarde nocturne ZIFFA — base PostgreSQL + médias Strapi.
#
# Aucun secret n'est lu ici : pg_dump s'exécute à l'intérieur du conteneur et
# récupère POSTGRES_USER / POSTGRES_DB depuis son propre environnement.
#
# Lancé par cron. Journal : ~/backups/backup.log
# Restauration : voir ~/backups/RESTAURATION.md

set -euo pipefail

BACKUP_ROOT="${HOME}/backups"
DB_CONTAINER="ziffa-db-1"
UPLOADS_VOLUME="ziffa_uploads"
RETENTION_DAYS=7

STAMP="$(date +%Y%m%d-%H%M%S)"
DAY="$(date +%Y%m%d)"
db_dir="${BACKUP_ROOT}/db"
uploads_dir="${BACKUP_ROOT}/uploads"
mkdir -p "$db_dir" "$uploads_dir"

log()  { printf '%s  %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"; }
fail() { log "ECHEC : $*"; exit 1; }

db_tmp="${db_dir}/.ziffa-db-${STAMP}.sql.gz.part"
up_tmp="${uploads_dir}/.ziffa-uploads-${DAY}.tgz.part"
# Un run interrompu ne doit jamais laisser derrière lui un fichier partiel qui
# ressemblerait à une sauvegarde. Le mv final rend ces rm sans effet.
trap 'rm -f "$db_tmp" "$up_tmp" 2>/dev/null || true' EXIT

log "--- Debut sauvegarde ${STAMP} ---"

# --- 1. Base de donnees -----------------------------------------------------
db_out="${db_dir}/ziffa-db-${STAMP}.sql.gz"

# set -o pipefail (via set -e ci-dessus) est vital sur ce pipe : sans lui, un
# pg_dump qui plante produirait quand meme un .gz parfaitement valide mais vide,
# et la sauvegarde passerait pour reussie jusqu'au jour de la restauration.
docker exec "$DB_CONTAINER" sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  | gzip -9 > "$db_tmp" || fail "pg_dump"

gzip -t "$db_tmp" || fail "archive DB corrompue"

# pg_dump n'ecrit cette ligne qu'apres avoir tout emis : sa presence prouve que
# le dump est complet et pas tronque en cours de route.
gunzip -c "$db_tmp" | tail -n 5 | grep -q 'PostgreSQL database dump complete' \
  || fail "dump DB tronque (marqueur de fin absent)"

mv "$db_tmp" "$db_out"
log "DB    OK   $(du -h "$db_out" | cut -f1)   $(basename "$db_out")"

# --- 2. Medias Strapi -------------------------------------------------------
# uploads est un volume Docker nomme, pas un dossier de l'hote : on le lit via
# un conteneur jetable monte en lecture seule.
up_out="${uploads_dir}/ziffa-uploads-${DAY}.tgz"

docker run --rm -v "${UPLOADS_VOLUME}:/data:ro" alpine \
  tar czf - -C /data . > "$up_tmp" || fail "tar uploads"

gzip -t "$up_tmp" || fail "archive uploads corrompue"
mv "$up_tmp" "$up_out"
log "MEDIA OK   $(du -h "$up_out" | cut -f1)   $(basename "$up_out")"

# --- 3. Retention -----------------------------------------------------------
# Purge seulement apres un succes complet : si la sauvegarde du jour a echoue,
# les anciennes sont tout ce qui reste et ne doivent surtout pas disparaitre.
find "$db_dir"      -name 'ziffa-db-*.sql.gz'   -mtime "+${RETENTION_DAYS}" -delete
find "$uploads_dir" -name 'ziffa-uploads-*.tgz' -mtime "+${RETENTION_DAYS}" -delete
find "$BACKUP_ROOT" -name '.*.part'             -mtime +1                   -delete

log "Purge > ${RETENTION_DAYS} j faite — $(ls -1 "$db_dir" | wc -l) dump(s), $(ls -1 "$uploads_dir" | wc -l) archive(s) media, total $(du -sh "$BACKUP_ROOT" | cut -f1)"
log "--- Fin sauvegarde ${STAMP} ---"
