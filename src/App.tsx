import { useEffect, useState } from "react";
import { Header, type AppView } from "./components/layout/Header";
import { ConversationList } from "./components/chat/ConversationList";
import { ChatPanel } from "./components/chat/ChatPanel";
import { ProfilePage } from "./components/profile/ProfilePage";
import { SettingsPage } from "./components/settings/SettingsPage";
import { useTheme } from "./hooks/useTheme";
import { useToast } from "./hooks/useToast";
import { conversations as initialConversations } from "./data/conversations";
import { initialMessages } from "./data/messages";
import { defaultProfile } from "./data/profile";
import { defaultPreferences } from "./data/preferences";
import { loadStoredState, saveStoredState } from "./lib/storage";
import type { Conversation } from "./types/conversation";
import type { Message } from "./types/message";
import type { UserProfile } from "./types/profile";
import type { AppPreferences } from "./types/preferences";
import "./styles/global.css";

function nowIso(): string {
  return new Date().toISOString();
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

const initialState = loadStoredState();

export default function App() {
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

  const [activeId, setActiveId] = useState<string | null>(initialConversations[0]?.id ?? null);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [view, setView] = useState<AppView>("chat");

  // Sync theme preference from persisted preferences? Theme stored separately in useTheme; keep as is.

  useEffect(() => {
    saveStoredState({
      version: 1,
      conversations,
      messages,
      profile,
      preferences,
    });
  }, [conversations, messages, profile, preferences]);

  const active = conversations.find((c) => c.id === activeId) ?? null;
  const activeMessages = activeId ? (messages[activeId] ?? []) : [];

  const handleSelect = (id: string) => {
    setActiveId(id);
    setMobileShowChat(true);
    setView("chat");
    // mark as read on open
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, unreadCount: 0 } : c)));
  };

  const handleNavigate = (next: AppView) => {
    setView(next);
    if (next === "chat") setMobileShowChat(false);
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

  const handleUpdateProfile = (next: UserProfile) => {
    setProfile(next);
    showToast({ type: "success", message: "Profil mis à jour." });
  };

  const handleUpdatePreferences = (next: AppPreferences) => {
    setPreferences(next);
    // apply theme if changed? preferences doesn't include theme; theme separate.
  };

  // Apply system theme preference? useTheme manages. Preferences.ui.animations could disable animations; not implemented fully.

  const appClass = `app${mobileShowChat ? " has-conversation" : ""}`;

  return (
    <div className={appClass}>
      <Header
        theme={resolved}
        onToggleTheme={toggle}
        currentView={view}
        onNavigate={handleNavigate}
      />
      <main className="app__main">
        {view === "chat" && (
          <>
            <div className="app__pane app__pane--list">
              <ConversationList
                conversations={conversations}
                activeId={activeId}
                onSelect={handleSelect}
                onTogglePin={handleTogglePin}
                onToggleArchive={handleToggleArchive}
                onToggleRead={handleToggleRead}
                onDelete={handleDeleteConversation}
              />
            </div>
            <div className="app__pane app__pane--chat">
              <ChatPanel
                conversation={active}
                messages={activeMessages}
                onSend={handleSend}
                onDeleteMessage={handleDeleteMessage}
                showToast={showToast}
                onBack={() => setMobileShowChat(false)}
                showBack={mobileShowChat}
              />
            </div>
          </>
        )}
        {view === "profile" && (
          <div className="app__pane app__pane--full">
            <ProfilePage
              profile={profile}
              onUpdate={handleUpdateProfile}
              onBack={() => handleNavigate("chat")}
              showBack={true}
            />
          </div>
        )}
        {view === "settings" && (
          <div className="app__pane app__pane--full">
            <SettingsPage
              preferences={preferences}
              onPreferencesChange={handleUpdatePreferences}
              onBack={() => handleNavigate("chat")}
              showBack={true}
              onEditProfile={() => handleNavigate("profile")}
            />
          </div>
        )}
      </main>
    </div>
  );
}
