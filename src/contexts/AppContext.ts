import { createContext } from "react";
import type { AppPreferences } from "../types/preferences";
import type { ApiUser } from "../services/apiClient";

export interface AppContextValue {
  user: ApiUser;
  setUser: (user: ApiUser) => void;
  preferences: AppPreferences;
  setPreferences: (preferences: AppPreferences) => void;
}

export const AppContext = createContext<AppContextValue | null>(null);
