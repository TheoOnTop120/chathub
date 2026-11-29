import { useState } from "react";
import { Header, type AppView } from "./components/layout/Header";
import { ConversationList } from "./components/chat/ConversationList";
import { ChatPanel } from "./components/chat/ChatPanel";
import { ProfilePage } from "./components/profile/ProfilePage";
import { SettingsPage } from "./components/settings/SettingsPage";
import { useTheme } from "./hooks/useTheme";
import { conversations as initialConversations } from "./data/conversations";
import { initialMessages } from "./data/messages";
import type { Conversation } from "./types/conversation";
import type { Message } from "./types/message";
import "./styles/global.css";

function nowIso(): string {
  return new Date().toISOString();
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

export default function App() {
  const { resolved, toggle } = useTheme();
  const [conversations, setConversations] = useState<Conversation[]>(initialConversations);
  const [messages, setMessages] = useState<Record<string, Message[]>>(initialMessages);
  const [activeId, setActiveId] = useState<string | null>(initialConversations[0]?.id ?? null);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [view, setView] = useState<AppView>("chat");

  const active = conversations.find((c) => c.id === activeId) ?? null;
  const activeMessages = activeId ? (messages[activeId] ?? []) : [];

  const handleSelect = (id: string) => {
    setActiveId(id);
    setMobileShowChat(true);
    setView("chat");
  };

  const handleNavigate = (next: AppView) => {
    setView(next);
    if (next === "chat") setMobileShowChat(false);
  };

  const handleSend = (text: string) => {
    if (!activeId) return;
    const sentAt = nowIso();
    const message: Message = {
      id: `${activeId}-${Date.now()}`,
      conversationId: activeId,
      text,
      sentAt,
      direction: "out",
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
              />
            </div>
            <div className="app__pane app__pane--chat">
              <ChatPanel
                conversation={active}
                messages={activeMessages}
                onSend={handleSend}
                onBack={() => setMobileShowChat(false)}
                showBack={mobileShowChat}
              />
            </div>
          </>
        )}
        {view === "profile" && (
          <div className="app__pane app__pane--full">
            <ProfilePage onBack={() => handleNavigate("chat")} showBack={true} />
          </div>
        )}
        {view === "settings" && (
          <div className="app__pane app__pane--full">
            <SettingsPage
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
