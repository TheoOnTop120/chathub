# ChatHub

Application de messagerie moderne, accessible depuis le navigateur et installable comme PWA.

## Stack

- React 19 + TypeScript
- Vite 8
- vite-plugin-pwa (PWA, service worker, manifest)
- ESLint + Prettier

## Identité visuelle

Reprise de l'identité Theo Server : thème sombre par défaut avec thème clair disponible,
fond graphite, surfaces sobres, accent turquoise et indigo, typographie Geist auto-hébergée
(aucune police chargée depuis un service externe).

## Structure

```
src/
  App.tsx
  main.tsx
  components/
    chat/        # liste de conversations, panneau de conversation
    layout/      # en-tête
    ui/          # Avatar, icônes, ThemeToggle
  data/          # données de démonstration
  hooks/         # useTheme
  styles/        # tokens + styles globaux
  types/
public/
  fonts/         # Geist auto-hébergé
  icons/         # icônes PWA
```

## Commandes utiles

```bash
npm install          # installer les dépendances
npm run dev          # serveur de développement
npm run build        # vérification TypeScript + build de production
npm run preview      # prévisualiser le build
npm run lint         # ESLint
npm run format       # Prettier (écriture)
npm run format:check # Prettier (vérification)
```

## Branches Git

- `main` : branche stable.
- `develop` : branche de développement.

Travail effectué sur `develop`. Aucun push n'a été réalisé.
