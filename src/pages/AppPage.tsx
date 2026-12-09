import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { IconMessage } from "../components/ui/Icon";
import { PasswordChangeDialog } from "../components/ui/PasswordChangeDialog";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import {
  ApiError,
  apiClient,
  type ApiConversation,
  type ApiMessage,
  type ApiMember,
  type ApiUser,
} from "../services/apiClient";
import "../styles/home.css";
import "../styles/dashboard.css";

function displayTime(value: string): string {
  return new Date(value).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

function peerName(conversation: ApiConversation, userId: string): string {
  return (
    conversation.members.find((member) => member.id !== userId)?.displayName ?? conversation.name
  );
}

export function AppPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<ApiUser | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);
  const [conversations, setConversations] = useState<ApiConversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ApiMessage[]>([]);
  const [loadedMessagesFor, setLoadedMessagesFor] = useState<string | null>(null);
  const [users, setUsers] = useState<ApiMember[]>([]);
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [messageToDelete, setMessageToDelete] = useState<string | null>(null);
  const loadingMessages = Boolean(selectedId && loadedMessagesFor !== selectedId);

  useEffect(() => {
    let active = true;
    async function loadWorkspace() {
      try {
        const [account, inbox] = await Promise.all([
          apiClient.currentUser(),
          apiClient.conversations(),
        ]);
        if (!active) return;
        setUser(account.user);
        setConversations(inbox.conversations);
        setSelectedId(inbox.conversations[0]?.id ?? null);
      } catch (requestError) {
        if (!active) return;
        if (requestError instanceof ApiError && requestError.status === 401) {
          setUnauthorized(true);
          return;
        }
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Impossible de charger votre espace.",
        );
      }
    }
    void loadWorkspace();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    apiClient
      .messages(selectedId)
      .then(({ messages: nextMessages }) => {
        if (active) {
          setMessages(nextMessages);
          setLoadedMessagesFor(selectedId);
        }
        return apiClient.markConversationRead(selectedId);
      })
      .then(() => apiClient.conversations())
      .then(({ conversations: nextConversations }) => {
        if (active) setConversations(nextConversations);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setLoadedMessagesFor(selectedId);
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Impossible de charger les messages.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [selectedId]);

  async function searchUsers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await apiClient.searchUsers(query.trim());
      setUsers(result.users);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "La recherche a échoué.");
    } finally {
      setBusy(false);
    }
  }

  async function startConversation(member: ApiMember) {
    setError("");
    setBusy(true);
    try {
      const { conversation } = await apiClient.createDirectConversation(member.id);
      setConversations((current) => [
        conversation,
        ...current.filter((item) => item.id !== conversation.id),
      ]);
      setSelectedId(conversation.id);
      setUsers([]);
      setQuery("");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Impossible de démarrer la conversation.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedId || !draft.trim()) return;
    setError("");
    setBusy(true);
    try {
      const { message } = await apiClient.sendMessage(selectedId, draft.trim());
      setMessages((current) => [...current, message]);
      setDraft("");
      const { conversations: nextConversations } = await apiClient.conversations();
      setConversations(nextConversations);
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : "Le message n'a pas pu être envoyé.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function deleteMessage() {
    if (!messageToDelete) return;
    setBusy(true);
    try {
      await apiClient.deleteMessage(messageToDelete);
      setMessages((current) => current.filter((message) => message.id !== messageToDelete));
      setMessageToDelete(null);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Le message n'a pas pu être supprimé.",
      );
      setMessageToDelete(null);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);
    try {
      await apiClient.logout();
    } finally {
      navigate("/", { replace: true });
    }
  }

  if (unauthorized) return <Navigate to="/" replace />;

  const selectedConversation = conversations.find((conversation) => conversation.id === selectedId);

  return (
    <div className="home-page dashboard-page">
      <a className="home-skip" href="#app-main">
        Aller au contenu
      </a>
      <header className="home-header">
        <Link className="home-brand" to="/app" aria-label="ChatHub, messagerie">
          <span className="home-brand__mark" aria-hidden="true">
            <IconMessage size={19} />
          </span>
          <span>ChatHub</span>
        </Link>
        <nav className="dashboard-account" aria-label="Compte">
          {user?.role === "admin" && <Link to="/admin">Administration</Link>}
          <span>{user?.displayName ?? "Chargement…"}</span>
          <button type="button" onClick={() => void logout()} disabled={busy}>
            Déconnexion
          </button>
        </nav>
      </header>

      <main className="dashboard-main" id="app-main">
        <section className="dashboard-welcome">
          <div>
            <p className="dashboard-eyebrow">Votre espace personnel</p>
            <h1>Bonjour{user ? `, ${user.displayName}` : ""}</h1>
            <p className="dashboard-identity">
              {user ? `@${user.username} · ${user.email}` : "Vérification de votre session…"}
            </p>
          </div>
          <div className="dashboard-count">
            <span>CONVERSATIONS</span>
            <strong>{conversations.length}</strong>
          </div>
        </section>

        {error && (
          <p className="dashboard-error" role="alert">
            {error}
          </p>
        )}

        <div className="dashboard-grid">
          <aside className="dashboard-sidebar" aria-label="Contacts et conversations">
            <section className="dashboard-section">
              <h2>Nouvelle conversation</h2>
              <form className="dashboard-search" onSubmit={searchUsers}>
                <label className="sr-only" htmlFor="dashboard-user-search">
                  Rechercher un pseudo ou un nom
                </label>
                <input
                  id="dashboard-user-search"
                  minLength={2}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Pseudo ou nom (2 caractères min.)"
                  value={query}
                />
                <button type="submit" disabled={busy || query.trim().length < 2}>
                  Chercher
                </button>
              </form>
              {users.length > 0 && (
                <ul className="dashboard-user-results" aria-label="Résultats de recherche">
                  {users.map((member) => (
                    <li key={member.id}>
                      <span>
                        <strong>{member.displayName}</strong>
                        <small>@{member.username}</small>
                      </span>
                      <button
                        type="button"
                        onClick={() => void startConversation(member)}
                        disabled={busy}
                      >
                        Écrire
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {query.trim().length >= 2 && users.length === 0 && !busy && (
                <p className="dashboard-hint">Aucun compte trouvé pour cette recherche.</p>
              )}
            </section>

            <section className="dashboard-section dashboard-inbox">
              <h2>
                Vos conversations <span>{conversations.length}</span>
              </h2>
              {conversations.length === 0 ? (
                <p className="dashboard-hint">
                  Aucune conversation. Recherchez un compte pour commencer.
                </p>
              ) : (
                <ul className="dashboard-conversations">
                  {conversations.map((conversation) => {
                    const name = user ? peerName(conversation, user.id) : conversation.name;
                    return (
                      <li key={conversation.id}>
                        <button
                          className={conversation.id === selectedId ? "is-selected" : ""}
                          type="button"
                          onClick={() => setSelectedId(conversation.id)}
                          aria-current={conversation.id === selectedId ? "true" : undefined}
                        >
                          <span className="dashboard-avatar" aria-hidden="true">
                            {name.slice(0, 2).toUpperCase()}
                          </span>
                          <span className="dashboard-conversation-copy">
                            <strong>{name}</strong>
                            <small>{conversation.lastMessage || "Nouvelle conversation"}</small>
                          </span>
                          {conversation.unreadCount > 0 && (
                            <span className="dashboard-unread">{conversation.unreadCount}</span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </aside>

          <section className="dashboard-chat" aria-label="Discussion privée">
            {selectedConversation ? (
              <>
                <header className="dashboard-chat-head">
                  <span className="dashboard-avatar" aria-hidden="true">
                    {peerName(selectedConversation, user?.id ?? "")
                      .slice(0, 2)
                      .toUpperCase()}
                  </span>
                  <div>
                    <h2>{peerName(selectedConversation, user?.id ?? "")}</h2>
                    <p>Conversation privée</p>
                  </div>
                </header>
                <div className="dashboard-messages" aria-live="polite" aria-label="Messages">
                  {loadingMessages ? (
                    <p className="dashboard-hint">Chargement des messages…</p>
                  ) : messages.length === 0 ? (
                    <p className="dashboard-empty">
                      Cette conversation est prête. Envoyez le premier message.
                    </p>
                  ) : (
                    messages.map((message) => (
                      <article
                        className={`dashboard-message${message.senderId === user?.id ? " is-mine" : ""}`}
                        key={message.id}
                      >
                        <p>{message.text}</p>
                        <time dateTime={message.sentAt}>{displayTime(message.sentAt)}</time>
                        {message.senderId === user?.id && (
                          <button
                            className="dashboard-message__delete"
                            type="button"
                            onClick={() => setMessageToDelete(message.id)}
                          >
                            Supprimer
                          </button>
                        )}
                      </article>
                    ))
                  )}
                </div>
                <form className="dashboard-compose" onSubmit={sendMessage}>
                  <label className="sr-only" htmlFor="dashboard-message">
                    Votre message
                  </label>
                  <input
                    id="dashboard-message"
                    maxLength={5000}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder="Écrire un message…"
                    value={draft}
                  />
                  <button type="submit" disabled={busy || !draft.trim()}>
                    Envoyer
                  </button>
                </form>
              </>
            ) : (
              <div className="dashboard-empty-state">
                <span className="home-brand__mark" aria-hidden="true">
                  <IconMessage size={22} />
                </span>
                <h2>Votre espace est prêt</h2>
                <p>Recherchez un autre compte pour démarrer une conversation privée.</p>
              </div>
            )}
          </section>
        </div>
      </main>

      <ConfirmDialog
        open={messageToDelete !== null}
        title="Supprimer ce message ?"
        message="Cette action est définitive."
        confirmLabel="Supprimer"
        onConfirm={() => void deleteMessage()}
        onCancel={() => setMessageToDelete(null)}
      />
      {user?.mustChangePassword && (
        <PasswordChangeDialog onDone={() => setUser({ ...user, mustChangePassword: false })} />
      )}
    </div>
  );
}
