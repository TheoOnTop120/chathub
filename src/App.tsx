import { useState } from "react";
import { Header } from "./components/layout/Header";
import { ConversationList } from "./components/chat/ConversationList";
import { ChatPanel } from "./components/chat/ChatPanel";
import { useTheme } from "./hooks/useTheme";
import { conversations } from "./data/conversations";
import "./styles/global.css";

export default function App() {
  const { theme, toggle } = useTheme();
  const [activeId, setActiveId] = useState<string | null>(conversations[0]?.id ?? null);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const active = conversations.find((c) => c.id === activeId) ?? null;

  const handleSelect = (id: string) => {
    setActiveId(id);
    setMobileShowChat(true);
  };

  const appClass = `app${mobileShowChat ? " has-conversation" : ""}`;

  return (
    <div className={appClass}>
      <Header theme={theme} onToggleTheme={toggle} />
      <main className="app__main">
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
      </main>
    </div>
  );
}
