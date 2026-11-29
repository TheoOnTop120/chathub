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
        {filtered.length === 0 ? (
          <p className="conv-list__empty">Aucune conversation trouvée.</p>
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
