# ChatHub

ChatHub est une application de messagerie en français, utilisable dans le navigateur et
installable comme PWA. Version **0.1.0**.

## Stack

- React 19 + TypeScript (mode strict) + Vite 8
- API Node.js 22.13+ et SQLite (`node:sqlite`), sans dépendance npm supplémentaire
- React Router 7 avec `BrowserRouter` (routes côté client)
- `vite-plugin-pwa` / Workbox pour le manifeste et le service worker
- Vitest + Testing Library pour les tests unitaires
- Playwright (projets desktop et mobile) pour les tests end-to-end
- ESLint + Prettier pour la qualité de code

L'interface fonctionne encore en mode démonstration autonome avec les données du navigateur.
Une API auto-hébergée est disponible pour les comptes et les conversations privées; le
branchement de l'interface sur cette API reste à faire.

## Identité visuelle

Interface inspirée de l'identité Theo Server : thème sombre par défaut, thème clair et mode
« Système » disponibles, fond graphite, surfaces sobres et accent turquoise/indigo
(`#5eead4` → `#818cf8`). La typographie Geist est auto-hébergée dans `public/fonts` : aucune
police n'est chargée depuis un service externe.

## Fonctionnalités

- **Discuter** : liste de conversations, sélection d'une discussion, envoi de messages avec
  horodatage et séparateurs « Aujourd'hui » / « Hier ».
- **Rechercher** : filtrage des conversations par nom ou dernier message, et des contacts par
  nom ou pseudo.
- **Organiser** : épingler, archiver/désarchiver, marquer comme lu/non lu, supprimer une
  conversation.
- **Messages** : réactions, réponse avec citation, édition, copie et suppression avec dialogue
  de confirmation.
- **Profil** : nom d'affichage, identifiant, biographie, statut de disponibilité et avatar image
  (stocké en local).
- **Thèmes** : sombre, clair ou synchronisé avec les préférences système ; le choix est partagé
  entre l'en-tête et la page Paramètres et survit au rechargement.
- **Contacts et groupes** : consultation du répertoire, création d'une conversation depuis un
  contact, création de groupes et gestion des membres.
- **Notifications** : liste de démonstration avec lecture individuelle/globale et suppression.
- **PWA** : installation sur l'appareil, ressources mises en cache et fonctionnement hors ligne
  après un premier chargement.
- **Stockage local** : conversations, messages, profil, préférences, notifications et groupes
  conservés dans le navigateur.

## Structure du projet

```
src/
  App.tsx                 # routeur et gestionnaire d'erreurs
  main.tsx                # point d'entrée React
  components/
    chat/                 # liste, éléments, panneau de chat, bulles de message
    layout/               # en-tête et layout applicatif
    profile/              # formulaire de profil
    settings/             # préférences et paramètres
    ui/                   # Avatar, icônes, toggles, toasts, dialogue de confirmation
    legal/                # pages Mentions légales et Confidentialité
    ErrorBoundary.tsx
  contexts/               # AppContext, ThemeContext, ToastContext
  data/                   # données de démonstration (conversations, messages, etc.)
  hooks/                  # useTheme, useToast
  lib/                    # storage.ts (+ storage.test.ts)
  pages/                  # ChatPage, ContactsPage, GroupsPage, NotificationsPage,
                          # ProfilePage, SettingsPage, NotFoundPage
  services/               # dataService (accès aux données)
  styles/                 # tokens CSS et styles globaux
  test/                   # setup.ts (mocks Vitest)
  types/                  # types partagés
e2e/                      # specs Playwright
docker/                   # configuration Nginx du conteneur
Dockerfile                # image de production
THIRD_PARTY_NOTICES.md    # licences des dépendances
.github/workflows/ci.yml  # intégration continue
public/                   # polices, icônes et manifeste PWA
dev-dist/                 # artefacts PWA générés en développement
dist/                     # build de production (généré)
```

## Commandes

```bash
npm ci                   # installer exactement les dépendances du lockfile
npm run dev              # serveur de développement (http://localhost:5173)
npm run api              # API Node (http://127.0.0.1:3001)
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

## Stockage local

Deux clés sont utilisées :

- `chathub-state` : état de l'application, au **format v1**
  (`version`, `conversations`, `messages`, `profile`, `preferences`, ainsi que les données de
  démonstration persistées selon l'intégration). Les données sont validées à la lecture ; une
  entrée non versionnée (v0) est migrée automatiquement vers v1, une version future est ignorée.
- `chathub-theme` : préférence de thème (`dark`, `light` ou `system`), indépendante de
  l'état des discussions.

Les erreurs d'accès à `localStorage` (quota dépassé, stockage désactivé) sont tolérées :
l'application continue à fonctionner en mémoire. Le bouton **Réinitialiser les données de
démonstration** (Paramètres) efface `chathub-state` après confirmation et recharge la page ;
le thème reste dans `chathub-theme`.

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

L'instance publique est servie en mode démonstration sur
**https://chathub.theoserver.duckdns.org**.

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

L'API Node/SQLite (`server/`) n'est **pas déployée** sur ce domaine : l'instance publique est la
démonstration autonome. Si elle est activée plus tard, elle devra écouter sur `127.0.0.1`,
avec `COOKIE_SECURE=true`, `CORS_ORIGINS=https://chathub.theoserver.duckdns.org` et un proxy
`/api/` dédié.

La CI (`.github/workflows/ci.yml`) s'exécute sur chaque `push` et `pull_request` : `npm ci`,
lint, vérification Prettier, tests unitaires et API, installation de Chromium, tests E2E puis
build. `main` est la branche stable et `develop` la branche de développement ; la CI ne déploie
rien automatiquement.

## Informations légales

Les pages « Mentions légales » et « Confidentialité » sont accessibles depuis le pied de page.
Leurs contenus sont renseignés dans `config/config.json` (déploiement) ou `public/config.json`
(développement). La liste des licences tierces est dans `THIRD_PARTY_NOTICES.md`, et la licence
des polices Geist dans `public/fonts/LICENSE-Geist.txt`.

## Fonctionnalités réelles vs démonstration

- **Réel et fonctionnel localement** : envoi de messages, réactions, réponses, édition,
  suppression, recherche, épinglage/archivage, profil, thèmes, préférences d'interface, PWA et
  persistance dans le navigateur.
- **Backend disponible, interface pas encore connectée** : l'API gère l'inscription, les
  sessions, la recherche d'utilisateurs et les conversations privées avec messages persistants.
  L'interface React utilise encore `localStorage`; ses conversations ne sont donc pas encore
  partagées entre comptes ou appareils.
- Les contacts/groupes/notifications de l'interface restent des données de démonstration. Les
  groupes ne disposent pas encore d'API de discussion, les sessions ne vérifient pas l'adresse
  e-mail et les messages ne sont pas diffusés en temps réel.
- Les **notifications** affichées ne sont jamais poussées par un serveur : seules les actions de
  l'utilisateur (marquer comme lu, effacer, supprimer) modifient la liste, conservée localement
  selon l'intégration.
- Les **groupes** et les **préférences de notification/confidentialité** sont des données de
  démonstration : elles peuvent être modifiées et conservées dans le stockage local, mais elles
  ne produisent aucun effet hors de l'appareil.
- La recherche est locale : elle ne porte que sur les données présentes dans le navigateur.

## Accessibilité et limites connues

- Chaque page possède un `h1`, un titre de document adapté à la route et un lien d'évitement
  vers le contenu.
- Les contrôles sont navigables au clavier ; les boutons à base d'emoji portent un `aria-label`
  et les dialogues de confirmation se ferment avec Échap en restaurant le focus.
- Les rôles ARIA (`dialog`, `menu`, `switch`, `radiogroup`, `log`, `separator`) sont utilisés pour
  les composants interactifs ; le réglage « Animations » permet de réduire les transitions.
- Limites : pas de synchronisation multi-appareils, pas de chiffrement des données, avatar
  enregistré en data URL (soumis au quota de `localStorage`), recherche limitée aux données
  locales et PWA indisponible hors HTTPS/localhost.

## Navigateurs

Dernières versions de Chromium/Chrome, Edge, Firefox et Safari. Les tests automatisés
Playwright ciblent Chromium, en viewport desktop et mobile (Pixel 5). Le programme
d'installation PWA dépend des capacités du navigateur et du système.
