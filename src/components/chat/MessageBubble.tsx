import { useRef, useState } from "react";
import type { Message } from "../../types/message";
import "./MessageBubble.css";

interface MessageBubbleProps {
  message: Message;
  messages: Message[];
  onReply: (message: Message) => void;
  onDelete: (id: string) => void;
  onCopy: (text: string) => void;
}

export function MessageBubble({
  message,
  messages,
  onReply,
  onDelete,
  onCopy,
}: MessageBubbleProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const replyTarget = message.replyTo ? messages.find((m) => m.id === message.replyTo) : undefined;

  const close = () => setMenuOpen(false);

  return (
    <div className={`chat-bubble chat-bubble--${message.direction}`}>
      {replyTarget && (
        <div className="chat-bubble__reply" aria-label="Message cité">
          <span className="chat-bubble__reply-bar" aria-hidden="true" />
          <span className="chat-bubble__reply-text">{replyTarget.text}</span>
        </div>
      )}
      <p>{message.text}</p>
      <div className="chat-bubble__foot">
        <time dateTime={message.sentAt}>
          {new Date(message.sentAt).toLocaleTimeString("fr-FR", {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </time>
        <button
          type="button"
          className="chat-bubble__more"
          aria-label="Actions du message"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
        >
          ⋯
        </button>
      </div>
      {menuOpen && (
        <div className="msg-menu" role="menu" ref={ref}>
          <button
            type="button"
            role="menuitem"
            className="msg-menu__item"
            onClick={() => {
              onReply(message);
              close();
            }}
          >
            Répondre
          </button>
          <button
            type="button"
            role="menuitem"
            className="msg-menu__item"
            onClick={() => {
              onCopy(message.text);
              close();
            }}
          >
            Copier
          </button>
          <button
            type="button"
            role="menuitem"
            className="msg-menu__item msg-menu__item--danger"
            onClick={() => {
              close();
              onDelete(message.id);
            }}
          >
            Supprimer
          </button>
        </div>
      )}
    </div>
  );
}
