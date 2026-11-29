import { Avatar } from "../ui/Avatar";
import "./ConversationItem.css";
import type { Conversation } from "../../types/conversation";

interface ConversationItemProps {
  conversation: Conversation;
  active: boolean;
  onSelect: (id: string) => void;
}

export function ConversationItem({ conversation, active, onSelect }: ConversationItemProps) {
  return (
    <button
      type="button"
      className={`conv-item${active ? " conv-item--active" : ""}`}
      onClick={() => onSelect(conversation.id)}
      aria-current={active ? "true" : undefined}
    >
      <Avatar
        initials={conversation.initials}
        color={conversation.avatarColor}
        size="md"
        online={conversation.online}
      />
      <span className="conv-item__body">
        <span className="conv-item__row">
          <span className="conv-item__name">{conversation.name}</span>
          <span className="conv-item__time">{conversation.lastMessageAt}</span>
        </span>
        <span className="conv-item__row">
          <span className="conv-item__preview">{conversation.lastMessage}</span>
          {conversation.unreadCount > 0 && (
            <span className="conv-item__badge" aria-label={`${conversation.unreadCount} non lus`}>
              {conversation.unreadCount}
            </span>
          )}
        </span>
      </span>
    </button>
  );
}
