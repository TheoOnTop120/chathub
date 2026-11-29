import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { Header } from "./Header";
import { useTheme } from "../../hooks/useTheme";
import { useToast } from "../../hooks/useToast";
import { conversations as initialConversations } from "../../data/conversations";
import { initialMessages } from "../../data/messages";
import { defaultProfile } from "../../data/profile";
import { defaultPreferences } from "../../data/preferences";
import { demoNotifications } from "../../data/notifications";
import { loadStoredState, saveStoredState } from "../../lib/storage";
import type { Conversation } from "../../types/conversation";
import type { Message } from "../../types/message";
import type { UserProfile } from "../../types/profile";
import type { AppPreferences } from "../../types/preferences";
import type { AppNotification } from "../../types/notification";
import { AppContext } from "../../contexts/AppContext";
import type { AppContextValue } from "../../contexts/AppContext";
import "../../styles/global.css";

function nowIso(): string {
  return new Date().toISOString();
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

const initialState = loadStoredState();

export function AppLayout() {
  const { resolved, toggle } = useTheme();
  const { showToast } = useToast();

  const [conversations, setConversations] = useState<Conversation[]>(
    initialState?.conversations?.length ? initialState.conversations : initialConversations,
  );
  const [messages, setMessages] = useState<Record<string, Message[]>>(
    initialState?.messages ?? initialMessages,
  );
  const [profile, setProfile] = useState<UserProfile>(initialState?.profile ?? defaultProfile);
  const [preferences, setPreferences] = useState<AppPreferences>(
    initialState?.preferences ?? defaultPreferences,
  );
  const [notifications, setNotifications] = useState<AppNotification[]>(demoNotifications);

  const [activeId, setActiveId] = useState<string | null>(initialConversations[0]?.id ?? null);
  const [mobileShowChat, setMobileShowChat] = useState(false);

  useEffect(() => {
    saveStoredState({ version: 1, conversations, messages, profile, preferences });
  }, [conversations, messages, profile, preferences]);

  const handleSelect = (id: string) => {
    setActiveId(id);
    setMobileShowChat(true);
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, unreadCount: 0 } : c)));
  };

  const handleSend = (text: string, replyTo?: string) => {
    if (!activeId) return;
    const sentAt = nowIso();
    const message: Message = {
      id: `${activeId}-${Date.now()}`,
      conversationId: activeId,
      text,
      sentAt,
      direction: "out",
      replyTo,
    };
    setMessages((prev) => ({
      ...prev,
      [activeId]: [...(prev[activeId] ?? []), message],
    }));
    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeId
          ? { ...c, lastMessage: text, lastMessageAt: formatTime(sentAt), unreadCount: 0 }
          : c,
      ),
    );
  };

  const handleTogglePin = (id: string) => {
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)));
    showToast({ type: "info", message: "Conversation mise à jour." });
  };

  const handleToggleArchive = (id: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, archived: !c.archived } : c)),
    );
    showToast({ type: "info", message: "Conversation archivée." });
  };

  const handleToggleRead = (id: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, unreadCount: c.unreadCount > 0 ? 0 : 1 } : c)),
    );
  };

  const handleDeleteConversation = (id: string) => {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    setMessages((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
    if (activeId === id) setActiveId(null);
    showToast({ type: "success", message: "Conversation supprimée." });
  };

  const handleDeleteMessage = (id: string) => {
    if (!activeId) return;
    setMessages((prev) => ({
      ...prev,
      [activeId]: (prev[activeId] ?? []).filter((m) => m.id !== id),
    }));
    showToast({ type: "success", message: "Message supprimé." });
  };

  const handleEditMessage = (id: string, text: string) => {
    if (!activeId) return;
    setMessages((prev) => ({
      ...prev,
      [activeId]: (prev[activeId] ?? []).map((m) => (m.id === id ? { ...m, text } : m)),
    }));
    showToast({ type: "success", message: "Message modifié." });
  };

  const handleReactMessage = (id: string, emoji: string) => {
    if (!activeId) return;
    setMessages((prev) => ({
      ...prev,
      [activeId]: (prev[activeId] ?? []).map((m) => {
        if (m.id !== id) return m;
        const reactions = m.reactions ?? [];
        const has = reactions.includes(emoji);
        return {
          ...m,
          reactions: has ? reactions.filter((r) => r !== emoji) : [...reactions, emoji],
        };
      }),
    }));
  };

  const handleUpdateProfile = (next: UserProfile) => {
    setProfile(next);
    showToast({ type: "success", message: "Profil mis à jour." });
  };

  const handleUpdatePreferences = (next: AppPreferences) => {
    setPreferences(next);
  };

  const value: AppContextValue = {
    conversations,
    setConversations,
    messages,
    setMessages,
    profile,
    preferences,
    notifications,
    setNotifications,
    activeId,
    setActiveId,
    mobileShowChat,
    setMobileShowChat,
    handleSelect,
    handleSend,
    handleTogglePin,
    handleToggleArchive,
    handleToggleRead,
    handleDeleteConversation,
    handleDeleteMessage,
    handleEditMessage,
    handleReactMessage,
    handleUpdateProfile,
    handleUpdatePreferences,
    setProfile,
    setPreferences,
  };

  return (
    <AppContext.Provider value={value}>
      <Header theme={resolved} onToggleTheme={toggle} />
      <main className="app__main">
        <Outlet context={{ mobileShowChat }} />
      </main>
    </AppContext.Provider>
  );
}
