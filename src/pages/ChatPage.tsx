import { useOutletContext } from "react-router-dom";
import { useContext } from "react";
import { AppContext } from "../contexts/AppContext";
import { useToast } from "../hooks/useToast";
import { ConversationList } from "../components/chat/ConversationList";
import { ChatPanel } from "../components/chat/ChatPanel";

export function ChatPage() {
  const ctx = useContext(AppContext)!;
  const { showToast } = useToast();
  const { mobileShowChat } = useOutletContext<{ mobileShowChat: boolean }>();

  const active = ctx.conversations.find((c) => c.id === ctx.activeId) ?? null;
  const activeMessages = ctx.activeId ? (ctx.messages[ctx.activeId] ?? []) : [];

  return (
    <div className={`app${mobileShowChat ? " has-conversation" : ""}`}>
      <h1 className="sr-only">Discussions</h1>
      <div className="app__pane app__pane--list">
        <ConversationList
          conversations={ctx.conversations}
          activeId={ctx.activeId}
          onSelect={ctx.handleSelect}
          onTogglePin={ctx.handleTogglePin}
          onToggleArchive={ctx.handleToggleArchive}
          onToggleRead={ctx.handleToggleRead}
          onDelete={ctx.handleDeleteConversation}
        />
      </div>
      <div className="app__pane app__pane--chat">
        <ChatPanel
          conversation={active}
          messages={activeMessages}
          onSend={ctx.handleSend}
          onDeleteMessage={ctx.handleDeleteMessage}
          onEditMessage={ctx.handleEditMessage}
          onReactMessage={ctx.handleReactMessage}
          showToast={showToast}
          onBack={() => ctx.setMobileShowChat(false)}
          showBack={mobileShowChat}
        />
      </div>
    </div>
  );
}
