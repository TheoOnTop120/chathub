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
    ErrorBoundary.tsx
  contexts/               # AppContext, ToastContext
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

## Déploiement statique

`npm run build` produit un dossier `dist/` entièrement statique, à servir derrière un serveur web.
Comme l'application utilise `BrowserRouter`, toutes les routes inconnues du serveur doivent être
réécrites vers `index.html` (le routage est ensuite géré côté client).

Exemple Nginx :

```nginx
limit_req_zone $binary_remote_addr zone=chathub_auth:10m rate=10r/m;

server {
    listen 80;
  server_name chat.theoserver.duckdns.org;
    root /var/www/chathub;
    index index.html;

  location ^~ /api/auth/ {
    limit_req zone=chathub_auth burst=20 nodelay;
    proxy_pass http://127.0.0.1:3001;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }

  location ^~ /api/ {
    proxy_pass http://127.0.0.1:3001;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }

    location / {
        try_files $uri $uri/ /index.html;
    }

    location ~* \.(js|css|png|svg|woff2)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    location = /sw.js {
        add_header Cache-Control "no-cache";
    }
}
```

Installer une version Node.js 22.13 ou supérieure sur Ubuntu, construire l'interface (`npm ci`
puis `npm run build`) et servir `dist/` depuis `/var/www/chathub`. L'API doit tourner comme
service système sous un utilisateur dédié, avec un répertoire de base de données persistant et
accessible en écriture. Exemple de variables de lancement :

```sh
HOST=127.0.0.1 \
PORT=3001 \
DATABASE_PATH=/var/lib/chathub/chathub.sqlite \
COOKIE_SECURE=true \
CORS_ORIGINS=https://chat.theoserver.duckdns.org \
npm run api
```

Configurer HTTPS dans Nginx/Certbot; le cookie de session est `HttpOnly`, `SameSite=Lax` et
`Secure` en production. L'API expose `GET /api/health`, inscription/connexion/déconnexion,
recherche d'utilisateurs, création de conversations privées et lecture/envoi/édition/suppression
de messages. Les messages sont persistés dans SQLite; les mots de passe sont dérivés avec
`scrypt`, et seuls les condensats des jetons de session sont stockés.

La CI (`.github/workflows/ci.yml`) s'exécute sur chaque `push` et `pull_request` : `npm ci`,
lint, vérification Prettier, tests unitaires et API, installation de Chromium, tests E2E puis
build.
Le dépôt est un dépôt Git local ordinaire : `main` est la branche stable et `develop` la branche
de développement. Les livraisons se font dans ce dépôt ; la CI ne pousse aucun commit et ne
déploie rien automatiquement.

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
Playwright ciblent Chromium, en viewport desktop et mobile (iPhone 13). Le programme
d'installation PWA dépend des capacités du navigateur et du système.
