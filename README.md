# ChatHub

ChatHub est une application de messagerie en français, utilisable dans le navigateur et
installable comme PWA. Version **0.4.0**.

## Stack

- React 19 + TypeScript (mode strict) + Vite 8
- API Node.js 22.13+ et SQLite (`node:sqlite`), sans dépendance npm supplémentaire
- React Router 7 avec `BrowserRouter` (routes côté client)
- `vite-plugin-pwa` / Workbox pour le manifeste et le service worker
- Vitest + Testing Library pour les tests unitaires
- Playwright (projets desktop et mobile) pour les tests end-to-end
- ESLint + Prettier pour la qualité de code

L'interface utilise l'API Node.js et SQLite de l'instance pour les comptes, les contacts,
les conversations et les messages. Les préférences d'affichage sont conservées dans le
navigateur. La création des comptes est réservée à l'administration; l'inscription publique
n'est pas disponible.

## Identité visuelle

Interface inspirée de l'identité Theo Server : thème sombre permanent, fond graphite, surfaces
sobres et accent turquoise unique. La typographie Geist est auto-hébergée dans `public/fonts` :
aucune police n'est chargée depuis un service externe.

## Fonctionnalités

- **Discussions** : conversations privées, messages persistants, édition et suppression des
  messages envoyés, actualisation périodique et manuelle.
- **Contacts** : recherche des comptes actifs et démarrage d'une conversation privée.
- **Profil** : consultation du compte connecté et modification du nom affiché et de l'identifiant.
- **Administration** : résumé, comptes, rôles, activation, réinitialisation des mots de passe,
  conversations et modération des messages.
- **Paramètres** : préférences d'affichage conservées localement.
- **PWA** : installation sur l'appareil, ressources mises en cache et fonctionnement hors ligne
  pour les ressources de l'interface; une connexion à l'API reste nécessaire pour les données.

## Structure du projet

```
src/
  App.tsx                 # routeur et gestionnaire d'erreurs
  main.tsx                # point d'entrée React
  components/
    layout/               # en-tête, pied de page et layout applicatif
    settings/             # préférences et paramètres
    ui/                   # Avatar, icônes, toggles, toasts, dialogue de confirmation
    legal/                # pages Mentions légales et Confidentialité
    ErrorBoundary.tsx
  contexts/               # AppContext et ToastContext
  data/                   # préférences et version de l'application
  hooks/                  # useToast
  pages/                  # accueil, connexion, discussions, contacts, profil, admin et paramètres
  services/               # client API
  styles/global.css       # l'unique feuille de style (sombre, un accent, zéro dégradé)
  test/                   # setup.ts (mocks Vitest)
  types/                  # types partagés
e2e/                      # specs Playwright
docker/                   # configuration Nginx du conteneur
Dockerfile                # image de production
                             # licences des dépendances dans ce README
.github/workflows/ci.yml  # intégration continue
public/                   # polices, icônes et manifeste PWA
dev-dist/                 # artefacts PWA générés en développement
dist/                     # build de production (généré)
```

## Commandes

```bash
npm ci                   # installer exactement les dépendances du lockfile
npm run dev              # serveur de développement (http://localhost:5173)
npm run api              # API Node (http://127.0.0.1:3002)
npm run api:watch        # API avec redémarrage automatique
npm run test:api         # tests d'intégration de l'API (Node 22.13+)
npm run build            # vérification TypeScript puis build de production
npm run preview          # prévisualiser le build localement
npm run lint             # ESLint
npm run format           # Prettier : formatage en place
npm run format:check     # Prettier : vérification sans modification
npm test                 # tests unitaires Vitest
npm run test:watch       # Vitest en mode watch
npm run test:e2e         # tests Playwright (desktop + mobile)
```

Avant les tests E2E en local, installer le navigateur :

```bash
npx playwright install --with-deps chromium
```

`PLAYWRIGHT_BASE_URL` permet de cibler une autre URL (par défaut `http://localhost:5173`).
Le serveur de test est réutilisé s'il tourne déjà.

## Préférences locales

La clé `chathub-preferences` conserve uniquement les préférences d'affichage. Comptes,
conversations et messages sont lus et modifiés via l'API. À l'ouverture d'une page authentifiée,
les anciennes clés de démonstration (`chathub-state`, `chathub-groups`, `chathub-privacy`) sont
supprimées.

## PWA

Le manifeste (`name: ChatHub`, `lang: fr`, `display: standalone`) et les icônes sont générés par
`vite-plugin-pwa`. Le service worker utilise `registerType: "autoUpdate"` : une nouvelle version
prend le relais dès qu'elle est détectée. Les polices, icônes, scripts, styles et la page HTML
sont précachés pour un fonctionnement hors ligne après la première visite.

- En développement, les artefacts PWA sont écrits dans `dev-dist/` (répertoire ignoré par Git).
- En production, ils sont générés dans `dist/`.
- L'installation se fait via le menu du navigateur (« Installer l'application ») et nécessite
  HTTPS ou `localhost`.

## Déploiement Docker sur le serveur Theo

Le domaine public **https://chathub.theoserver.duckdns.org** est servi par Nginx Proxy Manager, qui
termine le TLS et reverse-proxy les requêtes vers les conteneurs `chathub-web` (interface) et
`chathub-api` (API Node/SQLite) sur le réseau `nginx-proxy-manager_default`. Aucun déploiement n'est
effectué par les commandes de développement ou de test décrites ici.

- Le `Dockerfile` construit l'application (`npm ci`, `npm run build`) puis la sert avec Nginx
  alpine. Le service worker PWA est généré pendant le build.
- Le conteneur `chathub-web` n'expose **aucun port sur l'hôte** : il est uniquement accessible
  depuis le réseau Docker `nginx-proxy-manager_default`, avec l'alias `chathub-web`.
- Nginx Proxy Manager termine TLS avec le certificat wildcard `*.theoserver.duckdns.org`, force
  le HTTPS (301) et applique HSTS. La configuration est ajoutée dans
  `/data/nginx/custom/http.conf` du conteneur `nginx-proxy-manager` (une sauvegarde
  `http.conf.bak-chathub` est conservée).
- Les en-têtes `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` et
  `Permissions-Policy` sont ajoutés par Nginx dans le conteneur.
- Le système de fichiers du conteneur est en lecture seule, avec uniquement les répertoires
  temporaires Nginx en `tmpfs` et les capacités minimales (`CHOWN`, `SETUID`, `SETGID`).

Dossier de déploiement : `/home/theo7/chathub` (fichier `docker-compose.yml` et dossier `config`).

```bash
cd /home/theo7/chathub
docker compose up -d --build     # construire l'image et (re)démarrer le service
docker compose logs -f web       # journaux
docker compose ps                # état et healthcheck
```

Toute modification du code source est publiée en reconstruisant l'image. Les informations légales
sont lues au runtime depuis `/config.json` : éditer `/home/theo7/chathub/config/config.json`
suffit, sans rebuild.

L'API doit écouter sur `127.0.0.1`, avec `COOKIE_SECURE=true`, une origine autorisée dans
`CORS_ORIGINS` et un proxy `/api/` dédié. Vérifier l'authentification et les accès admin après
configuration, avant toute publication.

La CI (`.github/workflows/ci.yml`) s'exécute sur chaque `push` et `pull_request` : `npm ci`,
lint, vérification Prettier, tests unitaires et API, installation de Chromium, tests E2E puis
build. `main` est la branche stable et `develop` la branche de développement ; la CI ne déploie
rien automatiquement.

## Informations légales

Les pages « Mentions légales » et « Confidentialité » sont accessibles depuis le pied de page.
Leurs contenus sont renseignés dans `config/config.json` (déploiement) ou `public/config.json`
(développement). Les informations sur les composants tiers sont regroupées dans ce README,
et la licence des polices Geist dans `public/fonts/LICENSE-Geist.txt`.

## Fonctionnement et limites

- Les conversations prises en charge sont privées et à deux participants; les groupes et les
  notifications ne sont pas proposés faute d'API backend correspondante.
- La recherche porte sur les comptes actifs. L'inscription publique n'est pas disponible; un
  administrateur crée les comptes.
- Les messages sont actualisés périodiquement lorsque la discussion est visible, sans diffusion
  temps réel.
- Les préférences d'affichage restent locales. Les données de compte et les conversations sont
  gérées par l'API et stockées dans SQLite.

## Accessibilité et limites connues

- Chaque page possède un `h1`, un titre de document adapté à la route et un lien d'évitement
  vers le contenu.
- Les contrôles sont navigables au clavier ; les boutons à base d'emoji portent un `aria-label`
  et les dialogues de confirmation se ferment avec Échap en restaurant le focus.
- Les rôles ARIA (`dialog`, `menu`, `switch`, `radiogroup`, `log`, `separator`) sont utilisés pour
  les composants interactifs ; le réglage « Animations » permet de réduire les transitions.
- Limites : pas de diffusion temps réel, pas de chiffrement applicatif des messages et accès aux
  données indisponible hors connexion à l'API. La PWA nécessite HTTPS ou `localhost`.

## Composants tiers

ChatHub utilise les composants directs suivants. Leurs licences sont conservées dans les
paquets installés (`node_modules/<paquet>/LICENSE`) et dans les dépôts officiels.

| Composant                   | Version | Licence    | Référence                                            |
| --------------------------- | ------: | ---------- | ---------------------------------------------------- |
| @eslint/js                  |  9.39.5 | MIT        | https://eslint.org                                   |
| @playwright/test            |  1.65.1 | Apache-2.0 | https://playwright.dev                               |
| @testing-library/jest-dom   |   8.0.0 | MIT        | https://github.com/testing-library/jest-dom          |
| @types/node                 | 26.6.11 | MIT        | https://github.com/DefinitelyTyped/DefinitelyTyped   |
| @types/react                |  19.3.3 | MIT        | https://github.com/DefinitelyTyped/DefinitelyTyped   |
| @types/react-dom            |  19.3.0 | MIT        | https://github.com/DefinitelyTyped/DefinitelyTyped   |
| @vitejs/plugin-react        |   6.3.0 | MIT        | https://github.com/vitejs/vite-plugin-react          |
| eslint                      |  9.39.5 | MIT        | https://eslint.org                                   |
| eslint-config-prettier      |  10.1.9 | MIT        | https://github.com/prettier/eslint-config-prettier   |
| eslint-plugin-jsx-a11y      |  6.10.2 | MIT        | https://github.com/jsx-eslint/eslint-plugin-jsx-a11y |
| eslint-plugin-react         |  7.37.5 | MIT        | https://github.com/jsx-eslint/eslint-plugin-react    |
| eslint-plugin-react-hooks   |   7.1.1 | MIT        | https://react.dev                                    |
| eslint-plugin-react-refresh |  0.4.26 | MIT        | https://github.com/ReactTraining/react-refresh       |
| globals                     | 17.14.0 | MIT        | https://github.com/sindresorhus/globals              |
| jsdom                       |  31.0.1 | MIT        | https://github.com/jsdom/jsdom                       |
| prettier                    |  3.10.1 | MIT        | https://prettier.io                                  |
| react                       |  19.3.1 | MIT        | https://react.dev                                    |
| react-dom                   |  19.3.1 | MIT        | https://react.dev                                    |
| react-router-dom            |  7.18.7 | MIT        | https://github.com/remix-run/react-router            |
| typescript                  |   6.0.3 | Apache-2.0 | https://www.typescriptlang.org                       |
| typescript-eslint           |  8.74.0 | MIT        | https://typescript-eslint.io                         |
| vite                        |   8.4.0 | MIT        | https://vite.dev                                     |
| vite-plugin-pwa             |   2.0.0 | MIT        | https://github.com/vite-pwa/vite-plugin-pwa          |
| vitest                      |   5.1.2 | MIT        | https://vitest.dev                                   |

### Polices de caractères

Les fichiers Geist dans `public/fonts/` sont distribués sous **SIL Open Font License 1.1**.
Le texte intégral est conservé dans `public/fonts/LICENSE-Geist.txt` et doit accompagner toute
redistribution de ces polices. Aucune police n'est chargée depuis un service externe.

### Licences transitives

Les dépendances transitives conservent leurs propres licences dans l'arbre `node_modules`.
Aucune bibliothèque à licence copyleft forte n'est utilisée dans l'application servie : les
outils de développement (ESLint, Vitest, Playwright) ne sont pas embarqués dans l'image Docker.

## Navigateurs

Dernières versions de Chromium/Chrome, Edge, Firefox et Safari. Les tests automatisés
Playwright ciblent Chromium, en viewport desktop et mobile (Pixel 5). Le programme
d'installation PWA dépend des capacités du navigateur et du système.
