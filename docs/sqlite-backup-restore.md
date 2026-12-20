# Sauvegarde et restauration de la base SQLite

ChatHub stocke toutes ses données (comptes, sessions, conversations, messages) dans une
base SQLite unique gérée par `server/db.mjs`. Cette page documente la procédure de
sauvegarde et de restauration, ainsi que les précautions liées au mode WAL de SQLite.

## 1. Emplacement de la base de données

Le chemin de la base est défini par la variable d'environnement `DATABASE_PATH`.

| Environnement         | Valeur de `DATABASE_PATH`        | Chemin effectif                                                                                             |
| --------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Développement local   | `./data/chathub.sqlite` (défaut) | `<projet>/data/chathub.sqlite`                                                                              |
| Tests unitaires / E2E | `:memory:`                       | Base en mémoire, aucun fichier sur disque                                                                   |
| Production (Docker)   | non définie (utilise le défaut)  | `/app/data/chathub.sqlite` dans le conteneur `chathub-api`, stocké dans le volume Docker `chathub-api-data` |

Le fichier `.env.example` du projet définit `DATABASE_PATH=./data/chathub.sqlite`.

## 2. Mode WAL et cohérence des sauvegardes

SQLite est configuré en mode **WAL** (Write-Ahead Logging) par `server/db.mjs` :

```sql
PRAGMA journal_mode = WAL;
```

Ce mode crée jusqu'à trois fichiers sur disque :

- `chathub.sqlite` — base de données principale
- `chathub.sqlite-wal` — journal des écritures en cours (Write-Ahead Log)
- `chathub.sqlite-shm` — index de mémoire partagée pour le WAL

**Risque** : une simple copie du seul fichier `chathub.sqlite` pendant que l'application
est en cours d'exécution peut produire une sauvegarde incohérente, car certaines données
peuvent n'être écrites que dans le fichier `-wal` et pas encore dans le fichier principal.

## 3. Procédure de sauvegarde

### Prérequis

- Accès au système de fichiers où réside la base SQLite.
- Pour la production Docker : accès au volume `chathub-api-data` ou au conteneur `chathub-api`.

### Méthode recommandée : arrêt propre de l'application

Cette méthode garantit une sauvegarde cohérente car SQLite effectue un **checkpoint WAL**
lors de la fermeture propre de la base, fusionnant toutes les écritures dans le fichier
principal.

```bash
# 1. Arrêter le conteneur API (production) ou le processus Node (développement)
docker compose stop chathub-api

# 2. Copier le fichier de base de données
# Développement local :
cp /home/theo7/Bureau/talk-chat/data/chathub.sqlite /chemin/de/sauvegarde/chathub-$(date +%F).sqlite

# Production Docker (depuis l'hôte, via le conteneur) :
docker cp chathub-api:/app/data/chathub.sqlite /chemin/de/sauvegarde/chathub-$(date +%F).sqlite

# 3. Redémarrer l'application
docker compose start chathub-api
```

### Méthode alternative : sauvegarde en ligne avec l'outil SQLite CLI

Si l'outil `sqlite3` est disponible sur le système :

```bash
sqlite3 /chemin/vers/chathub.sqlite ".backup /chemin/de/sauvegarde/chathub-$(date +%F).sqlite"
```

La commande `.backup` de SQLite gère elle-même le mode WAL et produit une copie cohérente
sans arrêter l'application.

### Méthode alternative : sauvegarde en ligne avec Node.js

Depuis le code de l'application, la base `DatabaseSync` expose une méthode `backup()` :

```js
import { openDatabase } from "./server/db.mjs";

const db = openDatabase(process.env.DATABASE_PATH);
db.backup("/chemin/de/sauvegarde/chathub.sqlite");
db.close();
```

### Que sauvegarder ?

Sauvegardez le fichier `chathub.sqlite`. Les fichiers `-wal` et `-shm` ne sont pas
strictement nécessaires si la sauvegarde est faite après un arrêt propre de l'application
(le checkpoint WAL a fusionné les données dans le fichier principal).

### Fréquence et rétention

- Sauvegarde quotidienne recommandée.
- Conserver au moins les 7 derniers jours, plus une sauvegarde hebdomadaire mensuelle.
- Tester régulièrement la restauration sur une base de test (voir la section 5).

## 4. Procédure de restauration

### Prérequis

- L'application ChatHub doit être **arrêtée** avant la restauration pour éviter toute
  écriture concurrente pendant le remplacement du fichier.
- Ne restaurez jamais sur une base de production sans avoir d'abord vérifié la procédure
  sur une base de test.

### Étapes

```bash
# 1. Arrêter l'application
docker compose stop chathub-api

# 2. Sauvegarder l'état actuel (précaution avant écrasement)
cp /home/theo7/Bureau/talk-chat/data/chathub.sqlite /chemin/de/sauvegarde/chathub-avant-restauration-$(date +%F).sqlite

# 3. Remplacer le fichier de base par la sauvegarde
cp /chemin/de/sauvegarde/chathub-YYYY-MM-DD.sqlite /home/theo7/Bureau/talk-chat/data/chathub.sqlite

# 4. Supprimer les fichiers WAL/SHM obsolètes s'ils existent
rm -f /home/theo7/Bureau/talk-chat/data/chathub.sqlite-wal
rm -f /home/theo7/Bureau/talk-chat/data/chathub.sqlite-shm

# 5. Redémarrer l'application
docker compose start chathub-api
```

### En développement local

```bash
# Arrêter le processus Node (API)
# Puis remplacer le fichier :
cp /chemin/de/sauvegarde/chathub-YYYY-MM-DD.sqlite ./data/chathub.sqlite
rm -f ./data/chathub.sqlite-wal ./data/chathub.sqlite-shm
# Redémarrer l'API :
npm run api
```

## 5. Vérification de l'intégrité après restauration

Après restauration et avant de remettre l'application en production, exécutez la commande
SQL suivante sur la base restaurée :

```bash
sqlite3 /chemin/vers/chathub.sqlite "PRAGMA integrity_check;"
```

Résultat attendu : `ok`.

Vous pouvez aussi vérifier le nombre de tables et de lignes :

```bash
sqlite3 /chemin/vers/chathub.sqlite "SELECT name FROM sqlite_master WHERE type='table';"
sqlite3 /chemin/vers/chathub.sqlite "SELECT COUNT(*) FROM users;"
sqlite3 /chemin/vers/chathub.sqlite "SELECT COUNT(*) FROM conversations;"
sqlite3 /chemin/vers/chathub.sqlite "SELECT COUNT(*) FROM messages;"
```

Une requête `PRAGMA foreign_key_check` peut aussi être exécutée pour valider l'intégrité
des relations :

```bash
sqlite3 /chemin/vers/chathub.sqlite "PRAGMA foreign_key_check;"
```

(Aucune ligne retournée signifie que toutes les clés étrangères sont valides.)

## 6. Cas particulier : base en mémoire (`:memory:`)

Lors des tests, `DATABASE_PATH=:memory:` est utilisé. Une base en mémoire ne persiste pas
sur disque : **aucune sauvegarde ni restauration n'est possible** dans ce mode. Les données
sont perdues à l'arrêt de l'application.

## 7. Ce qui n'est pas couvert par cette procédure

- Les préférences d'affichage des utilisateurs sont stockées dans le navigateur
  (clé `localStorage` `chathub-preferences`) et ne font pas partie de la base SQLite.
- Les fichiers de configuration (`.env`, `config/config.json`) ne font pas partie de la
  base SQLite et doivent être sauvegardés séparément.
- Les images Docker elles-mêmes ne sont pas concernées par cette procédure.
