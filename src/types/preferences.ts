export interface NotificationPreferences {
  messages: boolean;
  groups: boolean;
  sounds: boolean;
  previews: boolean;
}

export interface UIPreferences {
  compact: boolean;
  animations: boolean;
  showPreviews: boolean;
}

export interface AppPreferences {
  notifications: NotificationPreferences;
  ui: UIPreferences;
}
