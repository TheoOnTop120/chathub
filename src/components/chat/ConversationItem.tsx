import { useEffect, useRef, useState } from "react";
import { Avatar } from "../ui/Avatar";
import type { Conversation } from "../../types/conversation";
import "./ConversationItem.css";

interface ConversationItemProps {
  conversation: Conversation;
  active: boolean;
  onSelect: (id: string) => void;
  onTogglePin: (id: string) => void;
  onToggleArchive: (id: string) => void;
  onToggleRead: (id: string) => void;
  onDelete: (id: string) => void;
}

export function ConversationItem({
  conversation,
  active,
  onSelect,
  onTogglePin,
  onToggleArchive,
  onToggleRead,
  onDelete,
}: ConversationItemProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [menuOpen]);

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") setMenuOpen(false);
  };

  return (
    <div
      className={`conv-item-wrap${conversation.pinned ? " conv-item-wrap--pinned" : ""}${conversation.archived ? " conv-item-wrap--archived" : ""}`}
      ref={menuRef}
      onKeyDown={handleKey}
    >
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
            <span className="conv-item__name">
              {conversation.pinned && (
                <span className="conv-item__pin" aria-label="Épinglée">
                  📌
                </span>
              )}
              {conversation.name}
            </span>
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

      <button
        type="button"
        className="conv-item__more"
        aria-label={`Actions pour ${conversation.name}`}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={(e) => {
          e.stopPropagation();
          setMenuOpen((v) => !v);
        }}
      >
        ⋯
      </button>

      {menuOpen && (
        <div className="conv-menu" role="menu" aria-label="Actions de la conversation">
          <button
            type="button"
            role="menuitem"
            className="conv-menu__item"
            onClick={() => {
              onToggleRead(conversation.id);
              setMenuOpen(false);
            }}
          >
            {conversation.unreadCount > 0 ? "Marquer comme lu" : "Marquer comme non lu"}
          </button>
          <button
            type="button"
            role="menuitem"
            className="conv-menu__item"
            onClick={() => {
              onTogglePin(conversation.id);
              setMenuOpen(false);
            }}
          >
            {conversation.pinned ? "Désépingler" : "Épingler"}
          </button>
          <button
            type="button"
            role="menuitem"
            className="conv-menu__item"
            onClick={() => {
              onToggleArchive(conversation.id);
              setMenuOpen(false);
            }}
          >
            {conversation.archived ? "Désarchiver" : "Archiver"}
          </button>
          <button
            type="button"
            role="menuitem"
            className="conv-menu__item conv-menu__item--danger"
            onClick={() => {
              setMenuOpen(false);
              onDelete(conversation.id);
            }}
          >
            Supprimer
          </button>
        </div>
      )}
    </div>
  );
}
