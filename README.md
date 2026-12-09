# ChatHub

ChatHub est une application de messagerie privée en français, utilisable dans le navigateur et
installable comme PWA. Version **0.2.0**.

Instance publique : https://chathub.theoserver.duckdns.org

## Pages

L'application ne compte que quatre URL :

| URL      | Rôle                                                                      |
| -------- | ------------------------------------------------------------------------- |
| `/`      | Accueil et connexion                                                      |
| `/app`   | Messagerie privée (accessible aux comptes connectés)                      |
| `/admin` | Panneau de contrôle (réservé au compte administrateur de l'environnement) |
| `/legal` | Mentions légales et confidentialité (deux sections ancrées)               |

Les anciennes routes de la démonstration (`/discussions`, `/connexion`, `/inscription`,
`/dashboard`, `/profil`, …) redirigent vers `/`.

## Comptes et administration

- **Inscription publique fermée** : aucun endpoint `/api/auth/register`. Tous les comptes sont
  créés par l'administrateur.
- **Administrateur** : le compte est défini par `ADMIN_EMAIL` et `ADMIN_PASSWORD` dans l'environnement
  du backend. Il se connecte avec le formulaire normal, puis accède à `/admin` via le lien présent
  dans l'en-tête. Le mot de passe de l'env est réappliqué à chaque démarrage : c'est la source de
  vérité.
- **Création d'un compte** : l'admin saisit nom affiché, identifiant et e-mail. Le backend génère un
  mot de passe temporaire affiché **une seule fois** dans l'interface. L'utilisateur est obligé de le
  changer à sa première connexion.
- **Panneau admin** : créer des comptes, réinitialiser un mot de passe (les sessions du compte sont
  alors invalidées), activer/désactiver un compte, promouvoir/rétrograder un rôle, supprimer un
  compte, lire les conversations et supprimer des messages ou des conversations.
- **Promotion** : un utilisateur promu `admin` obtient des droits dans l'API mais **ne peut pas**
  ouvrir `/admin` ; seul le compte défini par l'environnement peut y accéder.
- Le compte administrateur ne peut ni être désactivé, ni rétrogradé, ni supprimé depuis l'interface.

## Stack

- React 19 + TypeScript (mode strict) + Vite 8, React Router 7 (`BrowserRouter`)
- API Node.js 22.13+ et SQLite (`node:sqlite`), sans dépendance npm supplémentaire
- `vite-plugin-pwa` / Workbox pour le manifeste et le service worker
- Vitest + Testing Library, Playwright (desktop et mobile), ESLint + Prettier

## Structure

```
src/
  main.tsx                 # point d'entrée, importe l'unique feuille de style
  App.tsx                  # les quatre routes
  pages/                   # HomePage, AppPage, AdminPage
  components/
    legal/LegalPage.tsx    # contenu légal partagé
    ui/                    # icônes et dialogues de confirmation
  services/apiClient.ts    # toutes les requêtes /api
  lib/publicConfig.ts      # informations légales lues au runtime
  styles/app.css           # unique feuille de style, sections commentées
server/
  index.mjs                # démarrage, bootstrap du compte admin depuis l'env
  app.mjs                  # routes API, sessions et autorisations
  db.mjs                   # schéma SQLite et migrations
e2e/app.spec.ts            # parcours desktop et mobile
```

## Commandes

```bash
cp .env.example .env        # renseigner ADMIN_EMAIL / ADMIN_PASSWORD
npm ci
npm run dev                 # http://localhost:5173 (proxy /api vers 127.0.0.1:3002)
npm run api                 # API Node (http://127.0.0.1:3002)
npm run api:watch
npm run build               # vérification TypeScript puis build de production
npm run preview
npm run lint
npm run format
npm run format:check
npm test                    # tests unitaires Vitest
npm run test:api            # tests d'intégration de l'API (Node 22.13+)
npm run test:e2e            # Playwright : démarre l'API et Vite automatiquement
```

Le serveur de développement lit `.env` via `node --env-file-if-exists=.env`. Les tests E2E démarrent
l'API avec des identifiants administrateur de test et une base en mémoire.

Variables d'environnement du backend : `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `PORT`, `HOST`,
`DATABASE_PATH`, `COOKIE_SECURE`, `CORS_ORIGINS`, `AUTH_RATE_LIMIT_MAX` (optionnel, défaut 10).

## Sécurité

- Sessions en cookie `HttpOnly`, `SameSite=Lax`, `Secure` en production, 30 jours.
- Mots de passe hachés avec `scrypt` + sel aléatoire ; comparaison en temps constant.
- Limitation des tentatives de connexion (10 par défaut, fenêtre de 15 minutes).
- Contrôle de l'origine (`CORS_ORIGINS`) et API accessible uniquement via le proxy `/api/`.
- HTTPS forcé et HSTS via Nginx Proxy Manager ; en-têtes `X-Frame-Options` et `Referrer-Policy`
  ajoutés aussi par l'API (défense en profondeur).
- Conteneurs en lecture seule, capacités minimales, `/tmp` en `tmpfs` pour l'API, healthchecks et
  journaux rotatés. Le volume SQLite est le seul dossier modifiable de l'API.

## Déploiement

Dossier : `/home/theo7/chathub` (`docker-compose.yml`, `.env` du backend et `config/config.json`).
Deux conteneurs : `chathub-web` (statique, aucun port hôte) et `chathub-api` (base SQLite dans un
volume persistant). Nginx Proxy Manager termine TLS sur le domaine, force le HTTPS et route `/api/`
vers `chathub-api:3002`. La configuration NPM est dans `/data/nginx/custom/http.conf` du conteneur
(backup : `http.conf.bak-chathub`).

```bash
cd /home/theo7/chathub
docker compose up -d --build
docker compose ps
docker compose logs -f web
docker compose logs -f api
curl -fsS https://chathub.theoserver.duckdns.org/api/health
```

Les informations légales sont lues au runtime depuis `config/config.json` : les modifier ne
nécessite pas de rebuild. Le fichier `.env` (secrets) n'est jamais inclus dans l'image web.
