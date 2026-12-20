import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { IconSearch } from "../components/ui/Icon";
import { Avatar } from "../components/ui/Avatar";
import { useToast } from "../hooks/useToast";
import { apiClient, type ApiMember } from "../services/apiClient";

export function ContactsPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<ApiMember[]>([]);
  const [searching, setSearching] = useState(false);
  const [startingId, setStartingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const search = query.trim();
    if (search.length < 2) return;
    let mounted = true;
    const timer = window.setTimeout(() => {
      setSearching(true);
      setError("");
      void apiClient
        .searchUsers(search)
        .then(({ users: results }) => {
          if (mounted) setUsers(results);
        })
        .catch((requestError: unknown) => {
          if (mounted) {
            setUsers([]);
            setError(
              requestError instanceof Error ? requestError.message : "Recherche impossible.",
            );
          }
        })
        .finally(() => {
          if (mounted) setSearching(false);
        });
    }, 250);
    return () => {
      mounted = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  async function startConversation(member: ApiMember) {
    setStartingId(member.id);
    setError("");
    try {
      const { conversation } = await apiClient.createDirectConversation(member.id);
      showToast({ type: "success", message: `Conversation avec ${member.displayName} ouverte.` });
      navigate(`/discussions?conversation=${encodeURIComponent(conversation.id)}`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Conversation impossible.");
    } finally {
      setStartingId(null);
    }
  }

  function updateQuery(value: string) {
    setQuery(value);
    if (value.trim().length < 2) setUsers([]);
  }

  return (
    <section className="contacts-page" aria-label="Recherche de contacts">
      <header className="contacts-page__header">
        <h1>Contacts</h1>
      </header>
      <div className="contacts-page__search">
        <IconSearch size={16} className="conv-list__search-icon" />
        <input
          type="search"
          className="conv-list__search-input"
          placeholder="Rechercher par nom ou identifiant…"
          value={query}
          onChange={(event) => updateQuery(event.target.value)}
          aria-label="Rechercher un utilisateur"
        />
      </div>
      {error && (
        <p className="discussions-error" role="alert">
          {error}
        </p>
      )}
      {query.trim().length < 2 ? (
        <p className="conv-list__empty">Saisissez au moins deux caractères pour rechercher.</p>
      ) : searching ? (
        <p className="conv-list__empty" role="status">
          Recherche…
        </p>
      ) : users.length === 0 ? (
        <p className="conv-list__empty">Aucun utilisateur trouvé.</p>
      ) : (
        <div className="contacts-page__list">
          {users.map((member) => (
            <div className="contact-item" key={member.id}>
              <Avatar
                initials={member.displayName.slice(0, 2).toUpperCase()}
                color="var(--accent)"
                size="md"
              />
              <span className="contact-item__body">
                <span className="contact-item__name">{member.displayName}</span>
                <span className="contact-item__username">@{member.username}</span>
              </span>
              <button
                className="btn ghost sm"
                type="button"
                disabled={startingId !== null}
                onClick={() => void startConversation(member)}
              >
                {startingId === member.id ? "Ouverture…" : "Message"}
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
