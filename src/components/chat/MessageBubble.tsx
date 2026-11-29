import { useRef, useState } from "react";
import type { Message } from "../../types/message";
import "./MessageBubble.css";

interface MessageBubbleProps {
  message: Message;
  messages: Message[];
  onReply: (message: Message) => void;
  onDelete: (id: string) => void;
  onCopy: (text: string) => void;
  onEdit: (id: string, text: string) => void;
  onReact: (id: string, emoji: string) => void;
}

export function MessageBubble({
  message,
  messages,
  onReply,
  onDelete,
  onCopy,
  onEdit,
  onReact,
}: MessageBubbleProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(message.text);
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
      {editing ? (
        <form
          className="msg-edit"
          onSubmit={(e) => {
            e.preventDefault();
            if (editText.trim()) {
              onEdit(message.id, editText.trim());
              setEditing(false);
            }
          }}
        >
          <input
            type="text"
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            autoFocus
            aria-label="Modifier le message"
          />
          <button type="submit" className="msg-edit__btn">
            OK
          </button>
          <button
            type="button"
            className="msg-edit__btn"
            onClick={() => {
              setEditing(false);
              setEditText(message.text);
            }}
          >
            ✕
          </button>
        </form>
      ) : (
        <p>{message.text}</p>
      )}
      {message.reactions && message.reactions.length > 0 && (
        <div className="chat-bubble__reactions">
          {message.reactions.map((e) => (
            <button
              key={e}
              type="button"
              className="reaction-chip"
              onClick={() => onReact(message.id, e)}
            >
              {e}
            </button>
          ))}
        </div>
      )}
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
          <div className="msg-menu__reactions">
            {["👍", "❤️", "😂", "😮", "😢"].map((e) => (
              <button
                key={e}
                type="button"
                className="msg-menu__emoji"
                onClick={() => {
                  onReact(message.id, e);
                  close();
                }}
              >
                {e}
              </button>
            ))}
          </div>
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
            className="msg-menu__item"
            onClick={() => {
              setEditing(true);
              setEditText(message.text);
              close();
            }}
          >
            Modifier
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
