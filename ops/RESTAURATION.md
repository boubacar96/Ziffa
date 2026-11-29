# Restaurer ZIFFA depuis une sauvegarde

Mise en place le 2026-07-14. Procédure testée le jour même (restauration réelle
dans une base jetable : 69 tables, 44 films, 9 prix, 2 éditions retrouvés à
l'identique ; archive médias 494/494 fichiers).

## Ce qui est sauvegardé

| Quoi | Où | Quand |
|---|---|---|
| Base PostgreSQL (tout le contenu Strapi) | `~/backups/db/ziffa-db-AAAAMMJJ-HHMMSS.sql.gz` | chaque nuit 03h17 UTC |
| Médias Strapi (volume `ziffa_uploads`) | `~/backups/uploads/ziffa-uploads-AAAAMMJJ.tgz` | chaque nuit 03h17 UTC |

Script : `~/scripts/ziffa-backup.sh` — Journal : `~/backups/backup.log`
Rétention : 7 jours. Empreinte : ~95 Mo par jour, ~700 Mo au total.

**Non sauvegardé** (à recréer à la main en cas de perte totale du serveur) :
le fichier `~/ziffa/ziffa/.env` (secrets) — sa copie de référence est dans
`Ziffa-Documentation`, jamais sur le serveur seul. Le code vient de GitHub.

⚠️ Le projet en production est dans **`~/ziffa/ziffa`**. Le dossier parent
`~/ziffa` contient une ancienne copie du dépôt sans `.env` : n'y lancer aucune
commande `docker compose` (même nom de projet « ziffa » → risque de remplacer
les conteneurs de prod par une version sans configuration).

## Vérifier que ça tourne

```bash
tail -20 ~/backups/backup.log     # doit finir par "Fin sauvegarde" datée d'aujourd'hui
ls -lh ~/backups/db ~/backups/uploads
crontab -l
```

Si le journal montre `ECHEC`, la sauvegarde du jour n'a **pas** été faite et les
anciennes n'ont **pas** été purgées (c'est voulu). Corriger, puis relancer à la
main : `~/scripts/ziffa-backup.sh`.

## Restaurer la base

⚠️ Écrase tout le contenu du site. Sauvegarder d'abord l'état courant.

```bash
# 0. Filet : dump de l'état actuel avant d'écraser
~/scripts/ziffa-backup.sh

# 1. Couper les services qui écrivent dans la base
cd ~/ziffa/ziffa && docker compose stop cms frontend

# 2. Recréer une base vide
docker exec ziffa-db-1 sh -c 'psql -U $POSTGRES_USER -d postgres \
  -c "DROP DATABASE $POSTGRES_DB" -c "CREATE DATABASE $POSTGRES_DB"'

# 3. Réinjecter le dump choisi (adapter la date)
gunzip -c ~/backups/db/ziffa-db-AAAAMMJJ-HHMMSS.sql.gz \
  | docker exec -i ziffa-db-1 sh -c 'psql -U $POSTGRES_USER -d $POSTGRES_DB -q -v ON_ERROR_STOP=1'

# 4. Redémarrer
docker compose start cms frontend
docker compose logs -f cms
```

## Restaurer les médias

```bash
cd ~/ziffa/ziffa && docker compose stop cms

# Vider le volume puis y déverser l'archive
docker run --rm -v ziffa_uploads:/data alpine sh -c 'rm -rf /data/*'
gunzip -c ~/backups/uploads/ziffa-uploads-AAAAMMJJ.tgz \
  | docker run --rm -i -v ziffa_uploads:/data alpine tar xzf - -C /data

docker compose start cms
```

Base et médias vont ensemble : restaurer les deux **du même jour**, sinon Strapi
référencera des fichiers absents (images cassées sur le site).

## Tester une restauration sans risque

À refaire tous les 6 mois environ — c'est le seul moyen de savoir que les
sauvegardes valent quelque chose.

```bash
docker exec ziffa-db-1 sh -c 'psql -U $POSTGRES_USER -d postgres \
  -c "DROP DATABASE IF EXISTS ziffa_restore_test" -c "CREATE DATABASE ziffa_restore_test"'

gunzip -c ~/backups/db/ziffa-db-*.sql.gz | tail -1 > /dev/null   # dernier dump
gunzip -c "$(ls -t ~/backups/db/ziffa-db-*.sql.gz | head -1)" \
  | docker exec -i ziffa-db-1 sh -c 'psql -U $POSTGRES_USER -d ziffa_restore_test -q -v ON_ERROR_STOP=1'

# Doit renvoyer les mêmes nombres que la prod
docker exec ziffa-db-1 sh -c 'psql -U $POSTGRES_USER -d ziffa_restore_test -tAc \
  "SELECT count(*) FROM films"'

docker exec ziffa-db-1 sh -c 'psql -U $POSTGRES_USER -d postgres -c "DROP DATABASE ziffa_restore_test"'
```

## Limite connue : tout est sur le même disque

Les sauvegardes vivent sur le VPS qu'elles protègent. Elles couvrent la fausse
manip, la corruption de données et la bêtise applicative — **pas** la perte du
serveur (crash disque, incendie, compte suspendu). Pour ça il faut une copie
hors-site (rsync vers un autre VPS, ou push vers un bucket). Non fait à ce jour.
