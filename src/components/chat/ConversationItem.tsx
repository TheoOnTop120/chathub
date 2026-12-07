import { useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { Avatar } from "../ui/Avatar";
import type { Conversation } from "../../types/conversation";
import { AppContext } from "../../contexts/AppContext";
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

function formatLastMessageAt(value: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const daysAgo = Math.round((today.getTime() - day.getTime()) / 86_400_000);

  if (daysAgo === 0) {
    return date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  }
  if (daysAgo === 1) return "Hier";
  return date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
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
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const ctx = useContext(AppContext);
  const showPreviews = ctx?.preferences.ui.showPreviews ?? true;

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
    triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    wrapperRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();

    const handlePointerDown = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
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
      event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])'),
    );
    if (items.length === 0) return;
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    const step = event.key === "ArrowDown" ? 1 : -1;
    const next = current === -1 ? 0 : (current + step + items.length) % items.length;
    items[next].focus();
  };

  const timeLabel = formatLastMessageAt(conversation.lastMessageAt);
  const unread = conversation.unreadCount;

  return (
    <div
      role="listitem"
      className={`conv-item-wrap${conversation.pinned ? " conv-item-wrap--pinned" : ""}${conversation.archived ? " conv-item-wrap--archived" : ""}`}
      ref={wrapperRef}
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
                <>
                  <span className="conv-item__pin" aria-hidden="true">
                    📌
                  </span>
                  <span className="sr-only">Épinglée</span>
                </>
              )}
              {conversation.name}
            </span>
            {timeLabel && (
              <time className="conv-item__time" dateTime={conversation.lastMessageAt}>
                {timeLabel}
              </time>
            )}
          </span>
          <span className="conv-item__row">
            {showPreviews && <span className="conv-item__preview">{conversation.lastMessage}</span>}
            {unread > 0 && (
              <>
                <span className="conv-item__badge" aria-hidden="true">
                  {unread}
                </span>
                <span className="sr-only">
                  {unread} non lu{unread > 1 ? "s" : ""}
                </span>
              </>
            )}
          </span>
        </span>
      </button>

      <button
        ref={triggerRef}
        type="button"
        className="conv-item__more"
        aria-label={`Actions pour ${conversation.name}`}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-controls={menuOpen ? menuId : undefined}
        onClick={(e) => {
          e.stopPropagation();
          setMenuOpen((v) => !v);
        }}
      >
        ⋯
      </button>

      {menuOpen && (
        <div
          id={menuId}
          className="conv-menu"
          role="menu"
          tabIndex={-1}
          aria-label="Actions de la conversation"
          onKeyDown={handleMenuKeyDown}
        >
          <button
            type="button"
            role="menuitem"
            className="conv-menu__item"
            onClick={() => {
              onToggleRead(conversation.id);
              closeMenu();
            }}
          >
            {unread > 0 ? "Marquer comme lu" : "Marquer comme non lu"}
          </button>
          <button
            type="button"
            role="menuitem"
            className="conv-menu__item"
            onClick={() => {
              onTogglePin(conversation.id);
              closeMenu();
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
              closeMenu();
            }}
          >
            {conversation.archived ? "Désarchiver" : "Archiver"}
          </button>
          <button
            type="button"
            role="menuitem"
            className="conv-menu__item conv-menu__item--danger"
            onClick={() => {
              closeMenu();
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
