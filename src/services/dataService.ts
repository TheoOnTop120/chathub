// Couche d'accès aux données.
// Implémentation actuelle : stockage local (localStorage).
// Remplacer ces fonctions par des appels API lors de l'intégration backend.

import { loadStoredState, saveStoredState, clearStoredState } from "../lib/storage";

export const dataService = {
  async loadState() {
    return loadStoredState();
  },
  async saveState(state: Parameters<typeof saveStoredState>[0]) {
    saveStoredState(state);
  },
  async reset() {
    clearStoredState();
  },
};
