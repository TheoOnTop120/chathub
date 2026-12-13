import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PasswordChangeDialog } from "../components/ui/PasswordChangeDialog";
import { IconMessage, IconSearch } from "../components/ui/Icon";
import {
  ApiError,
  apiClient,
  type ApiConversation,
  type ApiMember,
  type ApiMessage,
  type ApiUser,
} from "../services/apiClient";

function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

function dayLabel(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Aujourd'hui";
  if (date.toDateString() === yesterday.toDateString()) return "Hier";
  return date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}

export function DiscussionsPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<ApiUser | null>(null);
  const [conversations, setConversations] = useState<ApiConversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ApiMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ApiMember[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [sending, setSending] = useState(false);
  const messagesRef = useRef<HTMLDivElement>(null);

  const active = conversations.find((conversation) => conversation.id === activeId) ?? null;

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const { user: current } = await apiClient.currentUser();
        if (!mounted) return;
        setUser(current);
        if (current.mustChangePassword) {
          setMustChangePassword(true);
          return;
        }
        const { conversations: list } = await apiClient.conversations();
        if (!mounted) return;
        setConversations(list);
        setActiveId(list[0]?.id ?? null);
      } catch (requestError) {
        if (!mounted) return;
        if (requestError instanceof ApiError && requestError.status === 401) {
          navigate("/connexion", { replace: true });
          return;
        }
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Impossible de charger vos discussions.",
        );
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void load();
    return () => {
      mounted = false;
    };
  }, [navigate]);

  useEffect(() => {
    if (!activeId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMessages([]);
      return;
    }
    let mounted = true;
    void apiClient
      .messages(activeId)
      .then(({ messages: list }) => {
        if (mounted) setMessages(list);
      })
      .catch((requestError: unknown) => {
        if (mounted) setError(requestError instanceof Error ? requestError.message : "Erreur.");
      });
    void apiClient.markConversationRead(activeId).catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [activeId]);

  useEffect(() => {
    const container = messagesRef.current;
    if (container) container.scrollTop = container.scrollHeight;
  }, [messages]);

  useEffect(() => {
    const search = query.trim();
    if (search.length < 2) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setResults([]);
      return;
    }
    let mounted = true;
    const timer = window.setTimeout(() => {
      void apiClient
        .searchUsers(search)
        .then(({ users }) => {
          if (mounted) setResults(users);
        })
        .catch(() => {
          if (mounted) setResults([]);
        });
    }, 250);
    return () => {
      mounted = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  async function selectConversation(id: string) {
    setActiveId(id);
    setError("");
    setQuery("");
    setResults([]);
    try {
      const { conversations: list } = await apiClient.conversations();
      setConversations(list);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Erreur.");
    }
  }

  async function startConversation(member: ApiMember) {
    setError("");
    try {
      const { conversation } = await apiClient.createDirectConversation(member.id);
      setConversations((prev) => [
        conversation,
        ...prev.filter((item) => item.id !== conversation.id),
      ]);
      setActiveId(conversation.id);
      setQuery("");
      setResults([]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Erreur.");
    }
  }

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !activeId || sending) return;
    setSending(true);
    setError("");
    try {
      const { message } = await apiClient.sendMessage(activeId, text);
      setMessages((prev) => [...prev, message]);
      setDraft("");
      const { conversations: list } = await apiClient.conversations();
      setConversations(list);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Message non envoyé.");
    } finally {
      setSending(false);
    }
  }

  async function handleLogout() {
    await apiClient.logout().catch(() => undefined);
    navigate("/connexion", { replace: true });
  }

  if (loading) {
    return (
      <div className="home-page discussions-loading">
        <p className="home-lead">Chargement de vos discussions…</p>
      </div>
    );
  }

  let previousDay = "";

  return (
    <div className={`discussions-page${active ? " has-active" : ""}`}>
      <aside className="discussions-sidebar" aria-label="Vos conversations">
        <div className="discussions-brand">
          <Link className="home-brand" to="/" aria-label="ChatHub, accueil">
            <span className="home-brand__mark" aria-hidden="true">
              <IconMessage size={19} />
            </span>
            <span>ChatHub</span>
          </Link>
          {user && (
            <button className="discussions-logout" onClick={handleLogout} type="button">
              {user.displayName} · Déconnexion
            </button>
          )}
        </div>

        <div className="discussions-search">
          <div className="discussions-search__field">
            <IconSearch size={17} />
            <input
              aria-label="Rechercher une personne"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Démarrer avec une personne…"
              type="search"
              value={query}
            />
          </div>
          {results.length > 0 && (
            <div className="discussions-results" aria-label="Personnes trouvées">
              {results.map((member) => (
                <button
                  className="discussions-result"
                  key={member.id}
                  onClick={() => void startConversation(member)}
                  type="button"
                >
                  <span className="discussions-avatar" aria-hidden="true">
                    {member.displayName.slice(0, 2).toUpperCase()}
                  </span>
                  <span>
                    <strong>{member.displayName}</strong>
                    <small>@{member.username}</small>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="discussions-list">
          <h2 className="discussions-list__title">Discussions</h2>
          {conversations.length === 0 ? (
            <p className="discussions-empty">
              Aucune conversation. Recherchez une personne ci-dessus pour commencer.
            </p>
          ) : (
            conversations.map((conversation, index) => (
              <button
                aria-current={conversation.id === activeId ? "true" : undefined}
                className={`discussions-conv${conversation.id === activeId ? " is-active" : ""}`}
                key={conversation.id}
                onClick={() => void selectConversation(conversation.id)}
                type="button"
              >
                <span
                  aria-hidden="true"
                  className={`discussions-avatar discussions-avatar--${
                    ["mint", "coral", "yellow"][index % 3]
                  }`}
                >
                  {conversation.name.slice(0, 2).toUpperCase()}
                </span>
                <span className="discussions-conv__copy">
                  <strong>{conversation.name}</strong>
                  <small>{conversation.lastMessage || "Aucun message"}</small>
                </span>
                {conversation.unreadCount > 0 && (
                  <span className="discussions-unread">{conversation.unreadCount}</span>
                )}
              </button>
            ))
          )}
        </div>
      </aside>

      <section className="discussions-chat" aria-label="Conversation">
        {error && (
          <p className="discussions-error" role="alert">
            {error}
          </p>
        )}
        {!active ? (
          <div className="discussions-placeholder">
            <span className="discussions-placeholder__mark" aria-hidden="true">
              <IconMessage size={28} />
            </span>
            <h1>Vos discussions</h1>
            <p>
              Sélectionnez une conversation ou recherchez une personne pour écrire votre premier
              message.
            </p>
          </div>
        ) : (
          <>
            <header className="discussions-chat__header">
              <button className="discussions-back" onClick={() => setActiveId(null)} type="button">
                ← Retour
              </button>
              <span className="discussions-avatar discussions-avatar--mint" aria-hidden="true">
                {active.name.slice(0, 2).toUpperCase()}
              </span>
              <span>
                <strong>{active.name}</strong>
                <small>
                  {active.isGroup
                    ? `${active.members.length} participants`
                    : active.members.map((member) => `@${member.username}`).join(" · ")}
                </small>
              </span>
            </header>

            <div className="discussions-chat__messages" ref={messagesRef}>
              {messages.length === 0 ? (
                <p className="discussions-empty">Aucun message pour le moment.</p>
              ) : (
                messages.map((message) => {
                  const day = dayLabel(message.sentAt);
                  const showDay = day !== previousDay;
                  previousDay = day;
                  const outgoing = message.senderId === user?.id;
                  return (
                    <div className="discussions-message" key={message.id}>
                      {showDay && <span className="discussions-day">{day}</span>}
                      <div
                        className={`discussions-bubble${outgoing ? " discussions-bubble--out" : " discussions-bubble--in"}`}
                      >
                        <span>{message.text}</span>
                        <time dateTime={message.sentAt}>{timeLabel(message.sentAt)}</time>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <form className="discussions-compose" onSubmit={handleSend}>
              <textarea
                aria-label="Votre message"
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder="Écrire un message…"
                rows={1}
                value={draft}
              />
              <button className="home-primary" disabled={sending || !draft.trim()} type="submit">
                {sending ? "Envoi…" : "Envoyer ↑"}
              </button>
            </form>
          </>
        )}
      </section>

      {mustChangePassword && <PasswordChangeDialog onDone={() => setMustChangePassword(false)} />}
    </div>
  );
}
