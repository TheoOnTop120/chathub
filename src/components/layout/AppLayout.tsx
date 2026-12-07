import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { useTheme } from "../../hooks/useTheme";
import { useToast } from "../../hooks/useToast";
import { conversations as initialConversations } from "../../data/conversations";
import { initialMessages } from "../../data/messages";
import { defaultProfile } from "../../data/profile";
import { defaultPreferences } from "../../data/preferences";
import { demoNotifications } from "../../data/notifications";
import { loadStoredState, STORAGE_VERSION, type StoredState } from "../../lib/storage";
import { dataService } from "../../services/dataService";
import type { Conversation } from "../../types/conversation";
import type { Message } from "../../types/message";
import type { UserProfile } from "../../types/profile";
import type { AppPreferences } from "../../types/preferences";
import { AppContext } from "../../contexts/AppContext";
import type { AppContextValue } from "../../contexts/AppContext";
import "../../styles/global.css";

function nowIso(): string {
  return new Date().toISOString();
}

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function createInitialState(): StoredState {
  return (
    loadStoredState() ?? {
      version: STORAGE_VERSION,
      conversations: initialConversations,
      messages: initialMessages,
      profile: defaultProfile,
      preferences: defaultPreferences,
      notifications: demoNotifications,
    }
  );
}

export function AppLayout() {
  const { resolved, toggle } = useTheme();
  const { showToast } = useToast();

  const [initial] = useState(createInitialState);
  const [conversations, setConversations] = useState<Conversation[]>(initial.conversations);
  const [messages, setMessages] = useState<Record<string, Message[]>>(initial.messages);
  const [profile, setProfile] = useState<UserProfile>(initial.profile);
  const [preferences, setPreferences] = useState<AppPreferences>(initial.preferences);
  const [notifications, setNotifications] = useState(initial.notifications);

  const [activeId, setActiveId] = useState<string | null>(
    initial.conversations.find((c) => !c.archived)?.id ?? initial.conversations[0]?.id ?? null,
  );
  const [mobileShowChat, setMobileShowChat] = useState(false);

  useEffect(() => {
    void dataService.saveState({
      version: STORAGE_VERSION,
      conversations,
      messages,
      profile,
      preferences,
      notifications,
    });
  }, [conversations, messages, profile, preferences, notifications]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.compact = String(preferences.ui.compact);
    root.dataset.animations = String(preferences.ui.animations);
    root.dataset.previews = String(preferences.ui.showPreviews);
  }, [preferences]);

  const handleSelect = (id: string) => {
    setActiveId(id);
    setMobileShowChat(true);
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, unreadCount: 0 } : c)));
  };

  const handleSend = (text: string, replyTo?: string) => {
    if (!activeId) return;
    const sentAt = nowIso();
    const message: Message = {
      id: makeId("msg"),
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
        c.id === activeId ? { ...c, lastMessage: text, lastMessageAt: sentAt, unreadCount: 0 } : c,
      ),
    );
  };

  const handleTogglePin = (id: string) => {
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)));
    showToast({ type: "info", message: "Conversation mise à jour." });
  };

  const handleToggleArchive = (id: string) => {
    const conversation = conversations.find((c) => c.id === id);
    const nextArchived = !conversation?.archived;
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, archived: nextArchived } : c)),
    );
    showToast({
      type: "info",
      message: nextArchived ? "Conversation archivée." : "Conversation restaurée.",
    });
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
    setNotifications((prev) => prev.filter((n) => n.conversationId !== id));
    if (activeId === id) {
      const remaining = conversations.filter((c) => c.id !== id && !c.archived);
      setActiveId(remaining[0]?.id ?? null);
      setMobileShowChat(false);
    }
    showToast({ type: "success", message: "Conversation supprimée." });
  };

  const handleDeleteMessage = (id: string) => {
    if (!activeId) return;
    const remaining = (messages[activeId] ?? []).filter((m) => m.id !== id);
    setMessages((prev) => ({
      ...prev,
      [activeId]: remaining.map((m) => (m.replyTo === id ? { ...m, replyTo: undefined } : m)),
    }));
    const last = remaining[remaining.length - 1];
    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeId
          ? {
              ...c,
              lastMessage: last?.text ?? "",
              lastMessageAt: last?.sentAt ?? "",
            }
          : c,
      ),
    );
    showToast({ type: "success", message: "Message supprimé." });
  };

  const handleEditMessage = (id: string, text: string) => {
    if (!activeId) return;
    setMessages((prev) => ({
      ...prev,
      [activeId]: (prev[activeId] ?? []).map((m) => (m.id === id ? { ...m, text } : m)),
    }));
    const list = messages[activeId] ?? [];
    if (list[list.length - 1]?.id === id) {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeId ? { ...c, lastMessage: text, lastMessageAt: nowIso() } : c,
        ),
      );
    }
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
      <main className="app__main" id="main-content">
        <Outlet context={{ mobileShowChat }} />
      </main>
      <Footer />
    </AppContext.Provider>
  );
}
