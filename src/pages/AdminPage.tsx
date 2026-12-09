import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { IconMessage } from "../components/ui/Icon";
import {
  ApiError,
  apiClient,
  type ApiAdminConversation,
  type ApiAdminMessage,
  type ApiAdminUser,
  type ApiSummary,
} from "../services/apiClient";
import "../styles/home.css";
import "../styles/admin.css";

type Tab = "overview" | "users" | "conversations";

function displayTime(value: string): string {
  return new Date(value).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

export function AdminPage() {
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [summary, setSummary] = useState<ApiSummary | null>(null);
  const [users, setUsers] = useState<ApiAdminUser[]>([]);
  const [userQuery, setUserQuery] = useState("");
  const [conversations, setConversations] = useState<ApiAdminConversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
  const [messages, setMessages] = useState<ApiAdminMessage[]>([]);
  const [newUser, setNewUser] = useState({ email: "", username: "", displayName: "" });
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);
  const [pending, setPending] = useState<{
    kind: "user" | "conversation" | "message";
    id: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function refresh() {
    const [nextSummary, nextUsers, nextConversations] = await Promise.all([
      apiClient.adminSummary(),
      apiClient.adminUsers(userQuery.trim()),
      apiClient.adminConversations(),
    ]);
    setSummary(nextSummary);
    setUsers(nextUsers.users);
    setConversations(nextConversations.conversations);
  }

  // Chargement initial unique : les rafraîchissements ultérieurs passent par refresh().
  useEffect(() => {
    let active = true;
    void apiClient
      .currentUser()
      .then(({ user }) => {
        if (!active) return;
        if (user.role !== "admin") {
          setAuthorized(false);
          return;
        }
        setAuthorized(true);
        void Promise.all([
          apiClient.adminSummary(),
          apiClient.adminUsers(""),
          apiClient.adminConversations(),
        ])
          .then(([nextSummary, nextUsers, nextConversations]) => {
            if (!active) return;
            setSummary(nextSummary);
            setUsers(nextUsers.users);
            setConversations(nextConversations.conversations);
          })
          .catch((requestError: unknown) => {
            if (active)
              setError(
                requestError instanceof Error ? requestError.message : "Chargement impossible.",
              );
          });
      })
      .catch(() => {
        if (active) setAuthorized(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function handleError(requestError: unknown, fallback: string) {
    setError(
      requestError instanceof ApiError
        ? requestError.message
        : requestError instanceof Error
          ? requestError.message
          : fallback,
    );
  }

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await apiClient.adminCreateUser(newUser);
      setCreated({ email: result.user.email, password: result.temporaryPassword });
      setNewUser({ email: "", username: "", displayName: "" });
      await refresh();
    } catch (requestError) {
      handleError(requestError, "Le compte n'a pas pu être créé.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleUser(
    user: ApiAdminUser,
    changes: { role?: "user" | "admin"; isActive?: boolean },
  ) {
    setError("");
    setBusy(true);
    try {
      await apiClient.adminUpdateUser(user.id, changes);
      await refresh();
    } catch (requestError) {
      handleError(requestError, "Le compte n'a pas pu être modifié.");
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword(user: ApiAdminUser) {
    setError("");
    setBusy(true);
    try {
      const { temporaryPassword } = await apiClient.adminResetPassword(user.id);
      setCreated({ email: user.email, password: temporaryPassword });
      await refresh();
    } catch (requestError) {
      handleError(requestError, "Le mot de passe n'a pas pu être réinitialisé.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!pending) return;
    setBusy(true);
    setError("");
    try {
      if (pending.kind === "user") await apiClient.adminDeleteUser(pending.id);
      if (pending.kind === "conversation") {
        await apiClient.adminDeleteConversation(pending.id);
        if (selectedConversation === pending.id) {
          setSelectedConversation(null);
          setMessages([]);
        }
      }
      if (pending.kind === "message") {
        await apiClient.adminDeleteMessage(pending.id);
        if (selectedConversation) {
          const result = await apiClient.adminMessages(selectedConversation);
          setMessages(result.messages);
        }
      }
      await refresh();
    } catch (requestError) {
      handleError(requestError, "La suppression a échoué.");
    } finally {
      setPending(null);
      setBusy(false);
    }
  }

  async function openConversation(id: string) {
    setSelectedConversation(id);
    setError("");
    setBusy(true);
    try {
      const result = await apiClient.adminMessages(id);
      setMessages(result.messages);
    } catch (requestError) {
      handleError(requestError, "Les messages n'ont pas pu être chargés.");
    } finally {
      setBusy(false);
    }
  }

  async function searchUsers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const result = await apiClient.adminUsers(userQuery.trim());
      setUsers(result.users);
    } catch (requestError) {
      handleError(requestError, "La recherche a échoué.");
    }
  }

  if (authorized === null) {
    return (
      <div className="admin-page">
        <main className="admin-main">
          <p className="admin-hint">Vérification des droits…</p>
        </main>
      </div>
    );
  }
  if (!authorized) return <Navigate to="/app" replace />;

  return (
    <div className="admin-page">
      <a className="home-skip" href="#admin-main">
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
          <Link to="/app">Messagerie</Link>
          <span>Administration</span>
        </nav>
      </header>

      <main className="admin-main" id="admin-main">
        <section className="dashboard-welcome">
          <div>
            <p className="dashboard-eyebrow">Panneau de contrôle</p>
            <h1>Administration</h1>
            <p className="dashboard-identity">
              Comptes, mots de passe et conversations de l&apos;instance.
            </p>
          </div>
        </section>

        <nav className="admin-tabs" aria-label="Sections d'administration">
          <button
            type="button"
            className={tab === "overview" ? "is-selected" : ""}
            onClick={() => setTab("overview")}
          >
            Vue d&apos;ensemble
          </button>
          <button
            type="button"
            className={tab === "users" ? "is-selected" : ""}
            onClick={() => setTab("users")}
          >
            Comptes <span>{users.length}</span>
          </button>
          <button
            type="button"
            className={tab === "conversations" ? "is-selected" : ""}
            onClick={() => setTab("conversations")}
          >
            Conversations <span>{conversations.length}</span>
          </button>
        </nav>

        {error && (
          <p className="dashboard-error" role="alert">
            {error}
          </p>
        )}

        {created && (
          <section className="admin-credential" aria-label="Mot de passe temporaire">
            <div>
              <strong>Nouvel accès pour {created.email}</strong>
              <p>
                Ce mot de passe est affiché une seule fois. Transmettez-le à l&apos;utilisateur : il
                devra le changer à sa première connexion.
              </p>
            </div>
            <code>{created.password}</code>
            <button
              type="button"
              onClick={() => setCreated(null)}
              aria-label="Masquer le mot de passe"
            >
              ×
            </button>
          </section>
        )}

        {tab === "overview" && (
          <section className="admin-overview" aria-label="Statistiques">
            <div className="admin-stat">
              <span>COMPTES</span>
              <strong>{summary?.users ?? "—"}</strong>
              <small>{summary?.activeUsers ?? "—"} actifs</small>
            </div>
            <div className="admin-stat">
              <span>CONVERSATIONS</span>
              <strong>{summary?.conversations ?? "—"}</strong>
              <small>privées</small>
            </div>
            <div className="admin-stat">
              <span>MESSAGES</span>
              <strong>{summary?.messages ?? "—"}</strong>
              <small>conservés sur le serveur</small>
            </div>
          </section>
        )}

        {tab === "users" && (
          <div className="admin-columns">
            <section className="admin-panel">
              <h2>Créer un compte</h2>
              <p className="admin-hint">
                L&apos;inscription publique est fermée : seul l&apos;administrateur crée les accès.
              </p>
              <form className="admin-form" onSubmit={createUser}>
                <label className="account-field">
                  <span>Nom affiché</span>
                  <input
                    maxLength={60}
                    required
                    value={newUser.displayName}
                    onChange={(event) =>
                      setNewUser({ ...newUser, displayName: event.target.value })
                    }
                  />
                </label>
                <label className="account-field">
                  <span>Identifiant</span>
                  <input
                    maxLength={20}
                    minLength={3}
                    pattern="[A-Za-z0-9_]+"
                    required
                    value={newUser.username}
                    onChange={(event) => setNewUser({ ...newUser, username: event.target.value })}
                  />
                </label>
                <label className="account-field">
                  <span>Adresse e-mail</span>
                  <input
                    type="email"
                    maxLength={254}
                    required
                    value={newUser.email}
                    onChange={(event) => setNewUser({ ...newUser, email: event.target.value })}
                  />
                </label>
                <button className="home-primary account-submit" disabled={busy} type="submit">
                  Créer le compte
                </button>
              </form>
            </section>

            <section className="admin-panel">
              <div className="admin-panel__head">
                <h2>Comptes existants</h2>
                <form className="admin-search" onSubmit={searchUsers}>
                  <label className="sr-only" htmlFor="admin-user-search">
                    Rechercher un compte
                  </label>
                  <input
                    id="admin-user-search"
                    placeholder="Rechercher…"
                    value={userQuery}
                    onChange={(event) => setUserQuery(event.target.value)}
                  />
                  <button type="submit">Chercher</button>
                </form>
              </div>
              <ul className="admin-list">
                {users.map((user) => (
                  <li key={user.id}>
                    <div className="admin-list__copy">
                      <strong>{user.displayName}</strong>
                      <small>
                        @{user.username} · {user.email}
                      </small>
                    </div>
                    <div className="admin-list__actions">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void toggleUser(user, { role: user.role === "admin" ? "user" : "admin" })
                        }
                      >
                        {user.role === "admin" ? "Retirer admin" : "Promouvoir"}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void toggleUser(user, { isActive: !user.isActive })}
                      >
                        {user.isActive ? "Désactiver" : "Activer"}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void resetPassword(user)}
                      >
                        Réinitialiser MDP
                      </button>
                      <button
                        type="button"
                        className="danger"
                        disabled={busy}
                        onClick={() => setPending({ kind: "user", id: user.id })}
                      >
                        Supprimer
                      </button>
                    </div>
                    <div className="admin-list__flags">
                      {!user.isActive && <span className="admin-tag">Inactif</span>}
                      {user.role === "admin" && (
                        <span className="admin-tag admin-tag--admin">Admin</span>
                      )}
                      {user.mustChangePassword && <span className="admin-tag">MDP temporaire</span>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}

        {tab === "conversations" && (
          <div className="admin-columns">
            <section className="admin-panel">
              <h2>Conversations</h2>
              <ul className="admin-list">
                {conversations.map((conversation) => (
                  <li key={conversation.id}>
                    <button
                      type="button"
                      className={`admin-list__select${selectedConversation === conversation.id ? " is-selected" : ""}`}
                      onClick={() => void openConversation(conversation.id)}
                    >
                      <strong>{conversation.name}</strong>
                      <small>
                        {conversation.messageCount} messages · {conversation.memberCount} membres
                      </small>
                    </button>
                    <button
                      type="button"
                      className="danger"
                      disabled={busy}
                      onClick={() => setPending({ kind: "conversation", id: conversation.id })}
                    >
                      Supprimer
                    </button>
                  </li>
                ))}
              </ul>
            </section>
            <section className="admin-panel">
              <h2>Messages</h2>
              {selectedConversation ? (
                <div className="admin-messages">
                  {messages.length === 0 ? (
                    <p className="admin-hint">Aucun message dans cette conversation.</p>
                  ) : (
                    messages.map((message) => (
                      <article key={message.id}>
                        <div>
                          <strong>{message.senderName}</strong>
                          <time dateTime={message.sentAt}>{displayTime(message.sentAt)}</time>
                        </div>
                        <p>{message.text}</p>
                        <button
                          type="button"
                          className="danger"
                          disabled={busy}
                          onClick={() => setPending({ kind: "message", id: message.id })}
                        >
                          Supprimer
                        </button>
                      </article>
                    ))
                  )}
                </div>
              ) : (
                <p className="admin-hint">Sélectionnez une conversation pour lire ses messages.</p>
              )}
            </section>
          </div>
        )}
      </main>

      <ConfirmDialog
        open={pending !== null}
        title="Confirmer la suppression"
        message="Cette action est définitive."
        confirmLabel="Supprimer"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}
