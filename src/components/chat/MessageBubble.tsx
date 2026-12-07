import { useCallback, useEffect, useId, useRef, useState } from "react";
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

const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢"];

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
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const editRef = useRef<HTMLInputElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (editing) editRef.current?.focus();
  }, [editing]);

  const replyTarget = message.replyTo ? messages.find((m) => m.id === message.replyTo) : undefined;

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
    triggerRef.current?.focus();
  }, []);

  const cancelEdit = () => {
    setEditing(false);
    setEditText(message.text);
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!menuOpen) return;

    // Le premier élément du menu reçoit le focus dès son ouverture.
    menuRef.current?.querySelector<HTMLButtonElement>("button")?.focus();

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) {
        closeMenu();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeMenu();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen, closeMenu]);

  const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not([disabled])"),
    );
    if (items.length === 0) return;
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    const step = event.key === "ArrowDown" ? 1 : -1;
    const next = current === -1 ? 0 : (current + step + items.length) % items.length;
    items[next].focus();
  };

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
            ref={editRef}
            type="text"
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                cancelEdit();
              }
            }}
            aria-label="Modifier le message"
          />
          <button type="submit" className="msg-edit__btn" aria-label="Enregistrer la modification">
            OK
          </button>
          <button
            type="button"
            className="msg-edit__btn"
            onClick={cancelEdit}
            aria-label="Annuler l'édition"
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
              aria-label={`Réagir avec ${e}`}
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
          ref={triggerRef}
          type="button"
          className="chat-bubble__more"
          aria-label="Actions du message"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-controls={menuOpen ? menuId : undefined}
          onClick={() => setMenuOpen((v) => !v)}
        >
          ⋯
        </button>
      </div>
      {menuOpen && (
        <div
          ref={menuRef}
          id={menuId}
          className="msg-menu"
          role="menu"
          tabIndex={-1}
          aria-label="Actions du message"
          onKeyDown={handleMenuKeyDown}
        >
          <div className="msg-menu__reactions">
            {QUICK_REACTIONS.map((e) => (
              <button
                key={e}
                type="button"
                role="menuitem"
                className="msg-menu__emoji"
                aria-label={`Réagir avec ${e}`}
                onClick={() => {
                  onReact(message.id, e);
                  closeMenu();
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
              closeMenu();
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
              closeMenu();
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
              closeMenu();
            }}
          >
            Modifier
          </button>
          <button
            type="button"
            role="menuitem"
            className="msg-menu__item msg-menu__item--danger"
            onClick={() => {
              closeMenu();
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
