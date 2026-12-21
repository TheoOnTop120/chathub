# ChatHub

**Une messagerie privée, simple et maîtrisée.**

ChatHub est une application PWA de messagerie personnelle avec conversations privées, gestion des contacts, administration des comptes et paramètres locaux. Elle repose sur React, une API Node.js et SQLite.

[Application](https://chathub.theoserver.duckdns.org) · [Fonctionnalités](#fonctionnalités) · [Démarrage](#démarrage) · [Déploiement](#déploiement)

![Version](https://img.shields.io/badge/version-0.4.0-20CFCB?style=flat-square)
![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22+-43853D?style=flat-square&logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Installable-5A0FC8?style=flat-square)

---

## Fonctionnalités

- **Discussions privées** avec historique persistant, édition et suppression des messages.
- **Contacts** pour rechercher les comptes actifs et ouvrir une conversation.
- **Profil** modifiable avec nom affiché et identifiant.
- **Administration** pour gérer les comptes, les rôles, les mots de passe et les messages.
- **Paramètres locaux** pour conserver les préférences d'affichage.
- **PWA** installable sur ordinateur et mobile avec mise en cache des ressources.
- **Sécurité** avec cookies protégés, protection CSRF, validation d'origine et limitation de débit.

> Les données nécessitent une connexion à l'API. Le mode hors ligne concerne l'interface mise en cache, pas l'accès aux conversations ou l'envoi de messages.

## Architecture

```text
Navigateur / PWA
       |
       v
Nginx Proxy Manager
       |
  +----+----+
  |         |
  v         v
Interface   API
React       Node.js
TypeScript  SQLite
```

| Couche | Technologie |
| --- | --- |
| Interface | React 19, TypeScript, React Router 7 |
| Build | Vite 8 |
| API | Node.js 22+ |
| Données | SQLite via `node:sqlite` |
| PWA | Workbox et `vite-plugin-pwa` |
| Tests | Vitest, Testing Library, Playwright |
| Qualité | ESLint, Prettier |
| Déploiement | Docker, Nginx |

## Structure

```text
.
├── src/
│   ├── components/     # Interface et composants réutilisables
│   ├── contexts/       # Contextes applicatifs
│   ├── data/           # Préférences et données locales
│   ├── pages/          # Pages principales
│   ├── services/       # Client API
│   └── styles/         # Styles globaux
├── server/             # API Node.js, base de données et tests
├── e2e/                # Tests Playwright
├── docker/             # Configuration Nginx
├── docs/               # Documentation technique
└── public/             # Config runtime, polices et icônes PWA
```

## Démarrage

### Prérequis

- Node.js 22.13 ou supérieur
- npm
- Chromium pour les tests Playwright

### Installation

```bash
git clone <URL_DU_DEPOT>
cd talk-chat
npm ci
```

### Développement

Dans deux terminaux :

```bash
# Interface sur http://localhost:5173
npm run dev
```

```bash
# API sur http://127.0.0.1:3002
npm run api
```

Pour relancer automatiquement l'API lors des modifications :

```bash
npm run api:watch
```

### Configuration locale

Le serveur API accepte notamment ces variables :

| Variable | Défaut | Rôle |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Adresse d'écoute |
| `PORT` | `3002` | Port HTTP |
| `DATABASE_PATH` | `./data/chathub.sqlite` | Fichier SQLite |
| `CORS_ORIGINS` | `http://localhost:5173` | Origines autorisées |
| `COOKIE_SECURE` | `false` | Active les cookies sécurisés |
| `ADMIN_EMAIL` | — | Compte administrateur initial |
| `ADMIN_PASSWORD` | — | Mot de passe administrateur initial |
| `TRUSTED_PROXY_IPS` | — | Adresses IP des proxies de confiance |

Exemple optionnel dans `.env` :

```dotenv
HOST=127.0.0.1
PORT=3002
CORS_ORIGINS=http://localhost:5173
COOKIE_SECURE=false
DATABASE_PATH=./data/chathub.sqlite
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=change-me
```

## Commandes

| Commande | Description |
| --- | --- |
| `npm ci` | Installe exactement les dépendances verrouillées |
| `npm run dev` | Lance l'interface Vite |
| `npm run api` | Lance l'API |
| `npm run api:watch` | Lance l'API avec rechargement automatique |
| `npm run build` | Vérifie TypeScript et construit la production |
| `npm run preview` | Prévisualise le build |
| `npm test` | Lance les tests unitaires |
| `npm run test:api` | Lance les tests d'intégration de l'API |
| `npm run test:e2e` | Lance les tests Playwright |
| `npm run lint` | Analyse le code avec ESLint |
| `npm run format` | Formate les fichiers avec Prettier |
| `npm run format:check` | Vérifie le formatage |

### Préparer Playwright

```bash
npx playwright install --with-deps chromium
```

`PLAYWRIGHT_BASE_URL` permet de choisir l'adresse testée. Par défaut : `http://localhost:5173`.

## Qualité

La CI vérifie automatiquement :

1. Installation exacte avec `npm ci`.
2. Analyse ESLint.
3. Vérification Prettier.
4. Tests unitaires Vitest.
5. Tests d'intégration de l'API.
6. Tests end-to-end Playwright sur Chromium.
7. Build TypeScript et Vite.

La branche `main` représente la version stable, tandis que `develop` accueille les évolutions. La CI contrôle le dépôt mais ne publie pas automatiquement.

## Déploiement

ChatHub est conçu pour être servi derrière un reverse proxy HTTPS.

- Application publique : https://chathub.theoserver.duckdns.org
- Interface : conteneur Nginx `chathub-web`
- API : conteneur Node.js `chathub-api`
- Stockage : fichier SQLite persistant
- TLS : Nginx Proxy Manager

Le reverse proxy transmet les requêtes `/api/` vers l'API et sert les ressources de l'application sur le reste des routes.

### Production

Depuis le serveur de déploiement :

```bash
cd /home/theo7/chathub
docker compose up -d --build
docker compose logs -f web
docker compose ps
```

Avant publication, vérifier notamment :

- `COOKIE_SECURE=true` avec HTTPS.
- `CORS_ORIGINS` limité aux origines autorisées.
- `TRUSTED_PROXY_IPS` configuré si nécessaire.
- `DATABASE_PATH` associé à un volume persistant.
- Sauvegarde et restauration de SQLite.
- Authentification et accès administrateur.

La documentation sur les en-têtes HTTP est disponible dans [docs/security-headers.md](docs/security-headers.md). La procédure SQLite se trouve dans [docs/sqlite-backup-restore.md](docs/sqlite-backup-restore.md).

## Sécurité

- Sessions authentifiées via cookie protégé.
- Protection CSRF sur les opérations d'écriture.
- Vérification de l'origine lorsqu'un en-tête `Origin` est fourni.
- Limitation du débit sur les opérations sensibles.
- Révocation de sessions lors des changements sensibles.
- En-têtes HTTP de sécurité.
- API séparée de l'interface.
- Dépendances vérifiées avec `npm audit`.

## PWA

Après une première visite, les ressources mises en cache peuvent rester disponibles hors ligne : page HTML, JavaScript, CSS, polices et icônes.

L'installation nécessite HTTPS ou `localhost`. Le service worker utilise une mise à jour automatique.

## Accessibilité

- Navigation avec lien d'évitement.
- Hiérarchie de titres cohérente.
- Titres de document adaptés aux routes.
- Contrôles accessibles au clavier.
- Dialogues compatibles avec Échap et restauration du focus.
- Réduction des animations selon les préférences système.

## Limites actuelles

- Conversations limitées à deux participants.
- Inscription publique désactivée.
- Aucun système de notifications push.
- Aucun échange temps réel par WebSocket.
- Actualisation périodique des discussions.
- Aucun chiffrement applicatif des messages.
- Les données ne sont pas consultables hors ligne.

## Mentions légales et confidentialité

Les pages correspondantes sont alimentées par `public/config.json` en développement et par `config/config.json` en production.

La police Geist est distribuée sous licence SIL Open Font License 1.1. Le texte de licence est conservé dans [public/fonts/LICENSE-Geist.txt](public/fonts/LICENSE-Geist.txt).

## Navigateurs

ChatHub vise les versions récentes de Chrome, Edge, Firefox et Safari. Les tests Playwright utilisent Chromium, notamment avec une configuration mobile Pixel 5.

La disponibilité de l'installation PWA dépend du navigateur et du système d'exploitation.

---

Développé et hébergé sur Theo Server · [Ouvrir ChatHub](https://chathub.theoserver.duckdns.org)
