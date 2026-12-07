import { useMemo, useState } from "react";
import { IconSearch } from "../ui/Icon";
import { ConversationItem } from "./ConversationItem";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import type { Conversation } from "../../types/conversation";

interface ConversationListProps {
  conversations: Conversation[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onTogglePin: (id: string) => void;
  onToggleArchive: (id: string) => void;
  onToggleRead: (id: string) => void;
  onDelete: (id: string) => void;
}

export function ConversationList({
  conversations,
  activeId,
  onSelect,
  onTogglePin,
  onToggleArchive,
  onToggleRead,
  onDelete,
}: ConversationListProps) {
  const [query, setQuery] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const activeList = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = conversations.filter((c) => !c.archived);
    const sorted = [...base].sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      return 0;
    });
    if (!q) return sorted;
    return sorted.filter(
      (c) => c.name.toLowerCase().includes(q) || c.lastMessage.toLowerCase().includes(q),
    );
  }, [conversations, query]);

  const archivedList = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = conversations.filter((c) => c.archived);
    if (!q) return base;
    return base.filter(
      (c) => c.name.toLowerCase().includes(q) || c.lastMessage.toLowerCase().includes(q),
    );
  }, [conversations, query]);

  const deleteConv = conversations.find((c) => c.id === deleteTarget);

  return (
    <aside className="conv-list" aria-label="Liste des conversations">
      <div className="conv-list__header">
        <p className="page-eyebrow">Messagerie</p>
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
          <div className="conv-list__empty-state" role="listitem">
            <p className="conv-list__empty-title">Aucune conversation</p>
            <p className="conv-list__empty-text">Vos discussions apparaîtront ici.</p>
          </div>
        ) : activeList.length === 0 && archivedList.length === 0 ? (
          <div className="conv-list__empty-state" role="listitem">
            <p className="conv-list__empty-title">Aucun résultat</p>
            <p className="conv-list__empty-text">Essayez un autre nom.</p>
          </div>
        ) : (
          <>
            {activeList.map((c) => (
              <ConversationItem
                key={c.id}
                conversation={c}
                active={c.id === activeId}
                onSelect={onSelect}
                onTogglePin={onTogglePin}
                onToggleArchive={onToggleArchive}
                onToggleRead={onToggleRead}
                onDelete={setDeleteTarget}
              />
            ))}

            {archivedList.length > 0 && (
              <div className="conv-list__archived" role="listitem">
                <button
                  type="button"
                  className="conv-list__archived-toggle"
                  onClick={() => setShowArchived((v) => !v)}
                  aria-expanded={showArchived}
                >
                  <span>Archivées ({archivedList.length})</span>
                  <span className="conv-list__archived-caret">{showArchived ? "▾" : "▸"}</span>
                </button>
                {showArchived && (
                  <div className="conv-list__archived-items" role="list">
                    {archivedList.map((c) => (
                      <ConversationItem
                        key={c.id}
                        conversation={c}
                        active={c.id === activeId}
                        onSelect={onSelect}
                        onTogglePin={onTogglePin}
                        onToggleArchive={onToggleArchive}
                        onToggleRead={onToggleRead}
                        onDelete={setDeleteTarget}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Supprimer la conversation"
        message={`Supprimer « ${deleteConv?.name ?? ""} » et tous ses messages ? Cette action est irréversible.`}
        confirmLabel="Supprimer"
        onConfirm={() => {
          if (deleteTarget) onDelete(deleteTarget);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </aside>
  );
}
