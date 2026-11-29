import type { AppPreferences } from "../types/preferences";

export const defaultPreferences: AppPreferences = {
  notifications: {
    messages: true,
    groups: true,
    sounds: false,
    previews: true,
  },
  ui: {
    compact: false,
    animations: true,
    showPreviews: true,
  },
};
