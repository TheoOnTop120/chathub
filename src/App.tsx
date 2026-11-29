import { useState } from "react";
import { Header, type AppView } from "./components/layout/Header";
import { ConversationList } from "./components/chat/ConversationList";
import { ChatPanel } from "./components/chat/ChatPanel";
import { ProfilePage } from "./components/profile/ProfilePage";
import { SettingsPage } from "./components/settings/SettingsPage";
import { useTheme } from "./hooks/useTheme";
import { conversations } from "./data/conversations";
import "./styles/global.css";

export default function App() {
  const { resolved, toggle } = useTheme();
  const [activeId, setActiveId] = useState<string | null>(conversations[0]?.id ?? null);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [view, setView] = useState<AppView>("chat");
  const active = conversations.find((c) => c.id === activeId) ?? null;

  const handleSelect = (id: string) => {
    setActiveId(id);
    setMobileShowChat(true);
    setView("chat");
  };

  const handleNavigate = (next: AppView) => {
    setView(next);
    if (next === "chat") setMobileShowChat(false);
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
