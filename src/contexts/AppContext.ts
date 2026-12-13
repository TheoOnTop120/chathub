import { createContext } from "react";
import type { Conversation } from "../types/conversation";
import type { Message } from "../types/message";
import type { UserProfile } from "../types/profile";
import type { AppPreferences } from "../types/preferences";
import type { AppNotification } from "../types/notification";

export interface AppContextValue {
  conversations: Conversation[];
  setConversations: (c: Conversation[]) => void;
  messages: Record<string, Message[]>;
  setMessages: (m: Record<string, Message[]>) => void;
  profile: UserProfile;
  preferences: AppPreferences;
  notifications: AppNotification[];
  setNotifications: (n: AppNotification[]) => void;
  activeId: string | null;
  setActiveId: (id: string | null) => void;
  mobileShowChat: boolean;
  setMobileShowChat: (v: boolean) => void;
  handleSelect: (id: string) => void;
  handleSend: (text: string, replyTo?: string) => void;
  handleTogglePin: (id: string) => void;
  handleToggleArchive: (id: string) => void;
  handleToggleRead: (id: string) => void;
  handleDeleteConversation: (id: string) => void;
  handleDeleteMessage: (id: string) => void;
  handleEditMessage: (id: string, text: string) => void;
  handleReactMessage: (id: string, emoji: string) => void;
  handleUpdateProfile: (next: UserProfile) => void;
  handleUpdatePreferences: (next: AppPreferences) => void;
  setProfile: (p: UserProfile) => void;
  setPreferences: (p: AppPreferences) => void;
}

export const AppContext = createContext<AppContextValue | null>(null);
