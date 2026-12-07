# Licences des composants tiers

ChatHub utilise les dépendances directes suivantes. Leurs licences sont conservées dans les
paquets installés (`node_modules/<paquet>/LICENSE`) et dans les dépôts officiels.

| Composant                   | Version | Licence    | Référence                                                |
| --------------------------- | ------- | ---------- | -------------------------------------------------------- |
| @eslint/js                  | 9.39.5  | MIT        | https://eslint.org                                       |
| @playwright/test            | 1.65.1  | Apache-2.0 | https://playwright.dev                                   |
| @testing-library/jest-dom   | 8.0.0   | MIT        | https://github.com/testing-library/jest-dom              |
| @testing-library/react      | 16.3.3  | MIT        | https://github.com/testing-library/react-testing-library |
| @testing-library/user-event | 14.6.13 | MIT        | https://github.com/testing-library/user-event            |
| @types/node                 | 26.6.11 | MIT        | https://github.com/DefinitelyTyped/DefinitelyTyped       |
| @types/react                | 19.3.3  | MIT        | https://github.com/DefinitelyTyped/DefinitelyTyped       |
| @types/react-dom            | 19.3.0  | MIT        | https://github.com/DefinitelyTyped/DefinitelyTyped       |
| @vitejs/plugin-react        | 6.3.0   | MIT        | https://github.com/vitejs/vite-plugin-react              |
| @vitest/ui                  | 5.1.2   | MIT        | https://vitest.dev                                       |
| eslint                      | 9.39.5  | MIT        | https://eslint.org                                       |
| eslint-config-prettier      | 10.1.9  | MIT        | https://github.com/prettier/eslint-config-prettier       |
| eslint-plugin-jsx-a11y      | 6.10.2  | MIT        | https://github.com/jsx-eslint/eslint-plugin-jsx-a11y     |
| eslint-plugin-react         | 7.37.5  | MIT        | https://github.com/jsx-eslint/eslint-plugin-react        |
| eslint-plugin-react-hooks   | 7.1.1   | MIT        | https://react.dev                                        |
| eslint-plugin-react-refresh | 0.4.26  | MIT        | https://github.com/ReactTraining/react-refresh           |
| globals                     | 17.14.0 | MIT        | https://github.com/sindresorhus/globals                  |
| jsdom                       | 31.0.1  | MIT        | https://github.com/jsdom/jsdom                           |
| prettier                    | 3.10.1  | MIT        | https://prettier.io                                      |
| react                       | 19.3.1  | MIT        | https://react.dev                                        |
| react-dom                   | 19.3.1  | MIT        | https://react.dev                                        |
| react-router-dom            | 7.18.7  | MIT        | https://github.com/remix-run/react-router                |
| typescript                  | 6.0.3   | Apache-2.0 | https://www.typescriptlang.org                           |
| typescript-eslint           | 8.74.0  | MIT        | https://typescript-eslint.io                             |
| vite                        | 8.4.0   | MIT        | https://vite.dev                                         |
| vite-plugin-pwa             | 2.0.0   | MIT        | https://github.com/vite-pwa/vite-plugin-pwa              |
| vitest                      | 5.1.2   | MIT        | https://vitest.dev                                       |

## Polices de caractères

Les fichiers Geist dans `public/fonts/` sont distribués sous **SIL Open Font License 1.1**.
Le texte intégral de cette licence est conservé dans `public/fonts/LICENSE-Geist.txt` et doit
accompagner toute redistribution de ces polices. Aucune police n'est chargée depuis un service
externe.

## Licences transitives

Les dépendances transitives conservent leurs propres licences dans l'arbre `node_modules`.
Aucune bibliothèque à licence copyleft forte n'est utilisée dans l'application servie : les
outils de développement (ESLint, Vitest, Playwright) ne sont pas embarqués dans l'image Docker.
