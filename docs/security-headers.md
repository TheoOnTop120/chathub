# En-têtes de sécurité HTTP

Ce document récapitule les en-têtes de sécurité utilisés par ChatHub, leur configuration
et leur emplacement (application Node.js ou Nginx Proxy Manager).

## 1. En-têtes gérés par l'application Node.js (`server/app.mjs`)

Ces en-têtes sont envoyés sur **toutes** les réponses de l'API :

| En-tête                  | Valeur                  | Objectif                                                |
| ------------------------ | ----------------------- | ------------------------------------------------------- |
| `Cache-Control`          | `no-store`              | Empêche la mise en cache des réponses sensibles.        |
| `X-Content-Type-Options` | `nosniff`               | Empêche le navigateur de deviner le type MIME.          |
| `X-Frame-Options`        | `DENY`                  | Empêche l'affichage de l'API dans une iframe.           |
| `Referrer-Policy`        | `no-referrer`           | N'envoie pas d'en-tête `Referer` vers les sites tiers.  |
| `Permissions-Policy`     | Voir section ci-dessous | Désactive les fonctionnalités navigateur non utilisées. |

### Permissions-Policy

Les fonctionnalités navigateur suivantes sont explicitement désactivées car non utilisées par ChatHub :

```
camera=(), microphone=(), geolocation=(), payment=(), usb=(),
bluetooth=(), magnetometer=(), gyroscope=(), accelerometer=(),
ambient-light-sensor=()
```

L'application n'utilise ni caméra, ni microphone, ni géolocalisation, ni paiement,
ni capteurs matériels (USB, Bluetooth, gyroscope, accéléromètre, capteur de lumière,
magnétomètre).

## 2. En-têtes gérés par Nginx Proxy Manager (production uniquement)

Le frontend et l'API sont servis derrière Nginx Proxy Manager en production. Les en-têtes
suivants doivent être configurés au niveau de NPM, **pas** dans l'application Node.js :

### Content-Security-Policy (CSP)

L'application Node.js ne sert que des réponses JSON (API). Le frontend HTML/JS/CSS est
servi par le conteneur Nginx (`chathub-web`). Une CSP ne doit donc pas être ajoutée dans
l'application Node.js, mais configurée dans Nginx Proxy Manager.

Exemple de configuration pour NPM (à adapter selon vos besoins) :

```
# Dans /data/nginx/custom/http.conf ou via l'interface NPM :
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';" always;
```

Ajustez cette politique si vous chargez des ressources externes (polices, icônes, scripts).

### Strict-Transport-Security (HSTS)

HSTS doit être activé **uniquement** en contexte HTTPS. Nginx Proxy Manager termine le
TLS et force la redirection HTTP → HTTPS (301). Configurez HSTS dans NPM :

```
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
```

Ne configurez pas HSTS sur un serveur HTTP de développement (l'API Node écoute en HTTP
par défaut sur `127.0.0.1:3002`).

### Autres en-têtes recommandés via NPM

| En-tête                  | Valeur suggérée | Objectif                 |
| ------------------------ | --------------- | ------------------------ |
| `X-Content-Type-Options` | `nosniff`       | Renforcé par l'app Node. |
| `X-Frame-Options`        | `DENY`          | Renforcé par l'app Node. |
| `Referrer-Policy`        | `no-referrer`   | Renforcé par l'app Node. |

## 3. Résumé

| Couche                           | En-têtes                                                                                                                |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Application Node.js (API)        | Cache-Control, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy                             |
| Nginx Proxy Manager (production) | Content-Security-Policy, Strict-Transport-Security (+ éventuellement les en-têtes ci-dessus pour défense en profondeur) |

Ne modifiez pas Nginx Proxy Manager depuis ce dépôt : cette configuration relève de votre environnement de déploiement.
