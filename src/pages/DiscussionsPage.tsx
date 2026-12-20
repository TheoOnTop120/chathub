import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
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
  const [searchParams, setSearchParams] = useSearchParams();
  const [initialConversationId] = useState(() => searchParams.get("conversation"));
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
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ApiMessage | null>(null);
  const conversationsRequestId = useRef(0);
  const messagesRequestId = useRef(0);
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
        const requestId = ++conversationsRequestId.current;
        const { conversations: list } = await apiClient.conversations();
        if (!mounted || requestId !== conversationsRequestId.current) return;
        setConversations(list);
        setActiveId(
          list.find((item) => item.id === initialConversationId)?.id ?? list[0]?.id ?? null,
        );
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
  }, [initialConversationId, navigate]);

  useEffect(() => {
    if (!user || mustChangePassword) return;
    let mounted = true;
    const interval = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const requestId = ++conversationsRequestId.current;
      void apiClient
        .conversations()
        .then(({ conversations: list }) => {
          if (mounted && requestId === conversationsRequestId.current) setConversations(list);
        })
        .catch((requestError: unknown) => {
          if (mounted) setError(requestError instanceof Error ? requestError.message : "Erreur.");
        });
    }, 10000);
    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, [mustChangePassword, user]);

  useEffect(() => {
    if (!activeId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMessages([]);
      return;
    }
    let mounted = true;
    setMessagesLoading(true);
    const refreshMessages = () => {
      const requestId = ++messagesRequestId.current;
      apiClient
        .messages(activeId)
        .then(({ messages: list }) => {
          if (mounted && requestId === messagesRequestId.current) setMessages(list);
        })
        .catch((requestError: unknown) => {
          if (mounted && requestId === messagesRequestId.current)
            setError(requestError instanceof Error ? requestError.message : "Erreur.");
        })
        .finally(() => {
          if (mounted && requestId === messagesRequestId.current) setMessagesLoading(false);
        });
    };
    void refreshMessages();
    void apiClient.markConversationRead(activeId).catch(() => undefined);
    setConversations((previous) =>
      previous.map((conversation) =>
        conversation.id === activeId ? { ...conversation, unreadCount: 0 } : conversation,
      ),
    );
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshMessages();
    }, 5000);
    return () => {
      mounted = false;
      window.clearInterval(interval);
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
    setSearchParams({ conversation: id });
    setError("");
    setQuery("");
    setResults([]);
    try {
      const requestId = ++conversationsRequestId.current;
      const { conversations: list } = await apiClient.conversations();
      if (requestId === conversationsRequestId.current) setConversations(list);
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
      conversationsRequestId.current += 1;
      setActiveId(conversation.id);
      setSearchParams({ conversation: conversation.id });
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
      const requestId = ++conversationsRequestId.current;
      const { conversations: list } = await apiClient.conversations();
      if (requestId === conversationsRequestId.current) setConversations(list);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Message non envoyé.");
    } finally {
      setSending(false);
    }
  }

  async function refreshAll() {
    setRefreshing(true);
    setError("");
    try {
      const conversationId = ++conversationsRequestId.current;
      const { conversations: list } = await apiClient.conversations();
      if (conversationId === conversationsRequestId.current) setConversations(list);
      if (activeId) {
        const messageId = ++messagesRequestId.current;
        const { messages: latest } = await apiClient.messages(activeId);
        if (messageId === messagesRequestId.current) setMessages(latest);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Actualisation impossible.");
    } finally {
      setRefreshing(false);
    }
  }

  async function saveEditedMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = editingText.trim();
    if (!editingId || !text) return;
    setError("");
    try {
      const { message } = await apiClient.editMessage(editingId, text);
      setMessages((previous) => previous.map((item) => (item.id === message.id ? message : item)));
      setEditingId(null);
      setEditingText("");
      await refreshAll();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Modification impossible.");
    }
  }

  async function deleteMessage() {
    if (!deleteTarget) return;
    const messageId = deleteTarget.id;
    conversationsRequestId.current += 1;
    messagesRequestId.current += 1;
    setDeleteTarget(null);
    setError("");
    try {
      await apiClient.deleteMessage(messageId);
      setMessages((previous) => previous.filter((message) => message.id !== messageId));
      await refreshAll();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Suppression impossible.");
    }
  }

  async function handleLogout() {
    await apiClient.logout().catch(() => undefined);
    navigate("/connexion", { replace: true });
  }

  async function finishPasswordChange() {
    setMustChangePassword(false);
    try {
      const { conversations: list } = await apiClient.conversations();
      setConversations(list);
      setActiveId(list[0]?.id ?? null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Chargement impossible.");
    }
  }

  if (loading) {
    return (
      <div className="home-page discussions-loading">
        <p className="home-lead">Chargement de vos discussions…</p>
      </div>
    );
  }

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
              <button
                className="discussions-back"
                onClick={() => {
                  setActiveId(null);
                  setSearchParams({});
                }}
                type="button"
              >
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
              <button
                className="btn ghost sm discussions-refresh"
                onClick={() => void refreshAll()}
                type="button"
                disabled={refreshing}
              >
                {refreshing ? "Actualisation…" : "Actualiser"}
              </button>
            </header>

            <div className="discussions-chat__messages" ref={messagesRef}>
              {messagesLoading ? (
                <p className="discussions-empty" role="status">
                  Chargement des messages…
                </p>
              ) : messages.length === 0 ? (
                <p className="discussions-empty">Aucun message pour le moment.</p>
              ) : (
                messages.map((message, index) => {
                  const day = dayLabel(message.sentAt);
                  const showDay =
                    index === 0 || day !== dayLabel(messages[index - 1].sentAt);
                  const outgoing = message.senderId === user?.id;
                  return (
                    <div className="discussions-message" key={message.id}>
                      {showDay && <span className="discussions-day">{day}</span>}
                      {editingId === message.id ? (
                        <form className="discussions-edit" onSubmit={saveEditedMessage}>
                          <textarea
                            aria-label="Modifier le message"
                            maxLength={5000}
                            value={editingText}
                            onChange={(event) => setEditingText(event.target.value)}
                          />
                          <div>
                            <button className="btn sm" type="submit">
                              Enregistrer
                            </button>
                            <button
                              className="btn ghost sm"
                              onClick={() => setEditingId(null)}
                              type="button"
                            >
                              Annuler
                            </button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <div
                            className={`discussions-bubble${outgoing ? " discussions-bubble--out" : " discussions-bubble--in"}`}
                          >
                            <span>{message.text}</span>
                            <time dateTime={message.sentAt}>
                              {timeLabel(message.sentAt)}
                              {message.editedAt ? " · modifié" : ""}
                            </time>
                          </div>
                          {outgoing && (
                            <div className="discussions-message-actions">
                              <button
                                className="btn ghost sm"
                                onClick={() => {
                                  setEditingId(message.id);
                                  setEditingText(message.text);
                                }}
                                type="button"
                              >
                                Modifier
                              </button>
                              <button
                                className="btn ghost sm"
                                onClick={() => setDeleteTarget(message)}
                                type="button"
                              >
                                Supprimer
                              </button>
                            </div>
                          )}
                        </>
                      )}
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

      {mustChangePassword && <PasswordChangeDialog onDone={() => void finishPasswordChange()} />}
      <ConfirmDialog
        open={deleteTarget !== null}
        title="Supprimer ce message ?"
        message="Cette action est irréversible."
        confirmLabel="Supprimer"
        onConfirm={() => void deleteMessage()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
