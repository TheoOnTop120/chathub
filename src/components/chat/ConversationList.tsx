import { useMemo, useState } from "react";
import { IconSearch } from "../ui/Icon";
import { ConversationItem } from "./ConversationItem";
import "./ConversationList.css";
import type { Conversation } from "../../types/conversation";

interface ConversationListProps {
  conversations: Conversation[];
  activeId: string | null;
  onSelect: (id: string) => void;
}

export function ConversationList({ conversations, activeId, onSelect }: ConversationListProps) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => c.name.toLowerCase().includes(q));
  }, [conversations, query]);

  return (
    <aside className="conv-list" aria-label="Liste des conversations">
      <div className="conv-list__header">
        <h2 className="conv-list__title">Discussions</h2>
      </div>
      <div className="conv-list__search">
        <IconSearch size={16} className="conv-list__search-icon" />
        <input
          type="search"
          className="conv-list__search-input"
          placeholder="Rechercher…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Rechercher une conversation"
        />
      </div>
      <div className="conv-list__items" role="list">
        {conversations.length === 0 ? (
          <div className="conv-list__empty-state">
            <span className="conv-list__empty-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                width="32"
                height="32"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </span>
            <p className="conv-list__empty-title">Aucune conversation</p>
            <p className="conv-list__empty-text">Vos discussions apparaîtront ici.</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="conv-list__empty-state">
            <span className="conv-list__empty-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                width="32"
                height="32"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </span>
            <p className="conv-list__empty-title">Aucun résultat</p>
            <p className="conv-list__empty-text">Essayez un autre nom.</p>
          </div>
        ) : (
          filtered.map((c) => (
            <ConversationItem
              key={c.id}
              conversation={c}
              active={c.id === activeId}
              onSelect={onSelect}
            />
          ))
        )}
      </div>
    </aside>
  );
}
