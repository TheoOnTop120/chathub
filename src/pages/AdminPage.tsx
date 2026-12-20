import { useContext, useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { AppContext } from "../contexts/AppContext";
import { apiClient } from "../services/apiClient";
import type {
  ApiAdminConversation,
  ApiAdminMessage,
  ApiAdminUser,
  ApiSummary,
} from "../services/apiClient";

type AdminTab = "users" | "conversations";
type DeleteTarget =
  | { kind: "user"; id: string; label: string }
  | { kind: "conversation"; id: string; label: string }
  | { kind: "message"; id: string; label: string };

const EMPTY_SUMMARY: ApiSummary = { users: 0, activeUsers: 0, conversations: 0, messages: 0 };

export function AdminPage() {
  const context = useContext(AppContext)!;
  const navigate = useNavigate();
  const [summary, setSummary] = useState<ApiSummary>(EMPTY_SUMMARY);
  const [users, setUsers] = useState<ApiAdminUser[]>([]);
  const [conversations, setConversations] = useState<ApiAdminConversation[]>([]);
  const [messages, setMessages] = useState<ApiAdminMessage[]>([]);
  const [activeTab, setActiveTab] = useState<AdminTab>("users");
  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
  const [userQuery, setUserQuery] = useState("");
  const [conversationQuery, setConversationQuery] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  const isAdmin = context.user.role === "admin";

  useEffect(() => {
    if (!isAdmin) {
      navigate("/discussions", { replace: true });
      return;
    }
    let mounted = true;
    void Promise.all([
      apiClient.adminSummary(),
      apiClient.adminUsers(),
      apiClient.adminConversations(),
    ])
      .then(([nextSummary, userResult, conversationResult]) => {
        if (!mounted) return;
        setSummary(nextSummary);
        setUsers(userResult.users);
        setConversations(conversationResult.conversations);
      })
      .catch((requestError: unknown) => {
        if (mounted)
          setError(requestError instanceof Error ? requestError.message : "Chargement impossible.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [isAdmin, navigate]);

  useEffect(() => {
    const query = userQuery.trim();
    if (!isAdmin) return;
    let mounted = true;
    const timer = window.setTimeout(
      () => {
        void apiClient
          .adminUsers(query)
          .then(({ users: results }) => {
            if (mounted) setUsers(results);
          })
          .catch((requestError: unknown) => {
            if (mounted) setError(requestError instanceof Error ? requestError.message : "Erreur.");
          });
      },
      query ? 250 : 0,
    );
    return () => {
      mounted = false;
      window.clearTimeout(timer);
    };
  }, [isAdmin, userQuery]);

  async function refreshSummary() {
    const nextSummary = await apiClient.adminSummary();
    setSummary(nextSummary);
  }

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusyId("create");
    setError("");
    setTemporaryPassword("");
    try {
      const result = await apiClient.adminCreateUser({ email, username, displayName });
      setTemporaryPassword(result.temporaryPassword);
      setUsers((previous) => [result.user, ...previous]);
      setDisplayName("");
      setUsername("");
      setEmail("");
      await refreshSummary();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Création impossible.");
    } finally {
      setBusyId(null);
    }
  }

  async function updateUser(id: string, values: { role?: "user" | "admin"; isActive?: boolean }) {
    setBusyId(id);
    setError("");
    try {
      const { user } = await apiClient.adminUpdateUser(id, values);
      setUsers((previous) => previous.map((item) => (item.id === id ? user : item)));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Modification impossible.");
    } finally {
      setBusyId(null);
    }
  }

  async function resetPassword(id: string) {
    setBusyId(id);
    setError("");
    setTemporaryPassword("");
    try {
      const result = await apiClient.adminResetPassword(id);
      setTemporaryPassword(result.temporaryPassword);
      setUsers((previous) =>
        previous.map((user) => (user.id === id ? { ...user, mustChangePassword: true } : user)),
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : "Réinitialisation impossible.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function selectConversation(conversation: ApiAdminConversation) {
    setSelectedConversation(conversation.id);
    setMessagesLoading(true);
    setError("");
    try {
      const result = await apiClient.adminMessages(conversation.id);
      setMessages(result.messages);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Chargement impossible.");
    } finally {
      setMessagesLoading(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setBusyId(target.id);
    setError("");
    try {
      if (target.kind === "user") {
        await apiClient.adminDeleteUser(target.id);
        setUsers((previous) => previous.filter((user) => user.id !== target.id));
        await refreshSummary();
      } else if (target.kind === "conversation") {
        await apiClient.adminDeleteConversation(target.id);
        setConversations((previous) => previous.filter((item) => item.id !== target.id));
        if (selectedConversation === target.id) {
          setSelectedConversation(null);
          setMessages([]);
        }
        await refreshSummary();
      } else {
        await apiClient.adminDeleteMessage(target.id);
        setMessages((previous) => previous.filter((message) => message.id !== target.id));
        await refreshSummary();
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Suppression impossible.");
    } finally {
      setBusyId(null);
    }
  }

  const filteredConversations = conversations.filter((conversation) =>
    `${conversation.name} ${conversation.lastMessage}`
      .toLocaleLowerCase("fr-FR")
      .includes(conversationQuery.trim().toLocaleLowerCase("fr-FR")),
  );

  if (!isAdmin) return null;

  return (
    <section className="admin-page" aria-label="Administration">
      <header className="admin-header">
        <div>
          <p className="admin-eyebrow">Gestion de l&apos;instance</p>
          <h1>Administration</h1>
        </div>
      </header>

      {error && (
        <p className="discussions-error" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <p role="status">Chargement des données d’administration…</p>
      ) : (
        <>
          <div className="admin-summary" aria-label="Résumé de l'instance">
            <div className="admin-stat">
              <span>Utilisateurs</span>
              <strong>{summary.users}</strong>
            </div>
            <div className="admin-stat">
              <span>Utilisateurs actifs</span>
              <strong>{summary.activeUsers}</strong>
            </div>
            <div className="admin-stat">
              <span>Conversations</span>
              <strong>{summary.conversations}</strong>
            </div>
            <div className="admin-stat">
              <span>Messages</span>
              <strong>{summary.messages}</strong>
            </div>
          </div>

          <div className="admin-tabs" role="tablist" aria-label="Gestion">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "users"}
              onClick={() => setActiveTab("users")}
            >
              Utilisateurs
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "conversations"}
              onClick={() => setActiveTab("conversations")}
            >
              Conversations
            </button>
          </div>

          {temporaryPassword && (
            <p className="admin-credential" role="status">
              Mot de passe temporaire, affiché une seule fois : <code>{temporaryPassword}</code>
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => setTemporaryPassword("")}
              >
                Masquer
              </button>
            </p>
          )}

          {activeTab === "users" ? (
            <div className="admin-users">
              <form className="admin-create" onSubmit={(event) => void createUser(event)}>
                <h2>Créer un utilisateur</h2>
                <label className="field">
                  <span>Nom affiché</span>
                  <input
                    required
                    maxLength={60}
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Identifiant</span>
                  <input
                    required
                    minLength={3}
                    maxLength={20}
                    pattern="[A-Za-z0-9_]+"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Adresse e-mail</span>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </label>
                <button className="btn" type="submit" disabled={busyId === "create"}>
                  {busyId === "create" ? "Création…" : "Créer le compte"}
                </button>
              </form>

              <div className="admin-toolbar">
                <h2>Comptes</h2>
                <input
                  type="search"
                  aria-label="Rechercher un utilisateur"
                  placeholder="Nom, identifiant ou e-mail"
                  value={userQuery}
                  onChange={(event) => setUserQuery(event.target.value)}
                />
              </div>
              <div className="admin-list">
                {users.map((user) => (
                  <article className="admin-user" key={user.id}>
                    <div className="admin-user__identity">
                      <strong>{user.displayName}</strong>
                      <span>
                        @{user.username} · {user.email}
                      </span>
                      {user.mustChangePassword && <small>Changement de mot de passe requis</small>}
                    </div>
                    <label className="admin-control">
                      <span>Rôle</span>
                      <select
                        aria-label={`Rôle de ${user.displayName}`}
                        value={user.role}
                        disabled={busyId === user.id}
                        onChange={(event) =>
                          void updateUser(user.id, { role: event.target.value as "user" | "admin" })
                        }
                      >
                        <option value="user">Utilisateur</option>
                        <option value="admin">Admin</option>
                      </select>
                    </label>
                    <label className="admin-control admin-control--toggle">
                      <input
                        type="checkbox"
                        aria-label={`Compte actif pour ${user.displayName}`}
                        checked={user.isActive}
                        disabled={busyId === user.id}
                        onChange={(event) =>
                          void updateUser(user.id, { isActive: event.target.checked })
                        }
                      />
                      <span>Actif</span>
                    </label>
                    <div className="admin-user__actions">
                      <button
                        className="btn ghost sm"
                        type="button"
                        disabled={busyId === user.id}
                        onClick={() => void resetPassword(user.id)}
                      >
                        Réinitialiser le mot de passe
                      </button>
                      <button
                        className="btn ghost sm"
                        type="button"
                        disabled={busyId === user.id}
                        onClick={() =>
                          setDeleteTarget({ kind: "user", id: user.id, label: user.displayName })
                        }
                      >
                        Supprimer
                      </button>
                    </div>
                  </article>
                ))}
                {users.length === 0 && (
                  <p className="conv-list__empty">Aucun utilisateur trouvé.</p>
                )}
              </div>
            </div>
          ) : (
            <div className="admin-conversations">
              <div className="admin-conversation-list">
                <div className="admin-toolbar">
                  <h2>Conversations</h2>
                  <input
                    type="search"
                    aria-label="Rechercher une conversation"
                    placeholder="Filtrer les conversations"
                    value={conversationQuery}
                    onChange={(event) => setConversationQuery(event.target.value)}
                  />
                </div>
                {filteredConversations.map((conversation) => (
                  <article className="admin-conversation" key={conversation.id}>
                    <button type="button" onClick={() => void selectConversation(conversation)}>
                      <strong>{conversation.name}</strong>
                      <span>
                        {conversation.memberCount} membres · {conversation.messageCount} messages
                      </span>
                      <small>{conversation.lastMessage || "Aucun message"}</small>
                    </button>
                    <button
                      className="btn ghost sm"
                      type="button"
                      disabled={busyId === conversation.id}
                      onClick={() =>
                        setDeleteTarget({
                          kind: "conversation",
                          id: conversation.id,
                          label: conversation.name,
                        })
                      }
                    >
                      Supprimer
                    </button>
                  </article>
                ))}
                {filteredConversations.length === 0 && (
                  <p className="conv-list__empty">Aucune conversation.</p>
                )}
              </div>
              <section className="admin-message-list" aria-label="Messages de la conversation">
                <h2>Messages</h2>
                {!selectedConversation ? (
                  <p className="conv-list__empty">Sélectionnez une conversation.</p>
                ) : messagesLoading ? (
                  <p role="status">Chargement des messages…</p>
                ) : (
                  messages.map((message) => (
                    <article className="admin-message" key={message.id}>
                      <div>
                        <strong>{message.senderName}</strong>
                        <time dateTime={message.sentAt}>
                          {new Date(message.sentAt).toLocaleString("fr-FR")}
                        </time>
                        <p>{message.text}</p>
                      </div>
                      <button
                        className="btn ghost sm"
                        type="button"
                        disabled={busyId === message.id}
                        onClick={() =>
                          setDeleteTarget({ kind: "message", id: message.id, label: message.text })
                        }
                      >
                        Supprimer
                      </button>
                    </article>
                  ))
                )}
              </section>
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title={`Supprimer ${deleteTarget?.kind === "user" ? "cet utilisateur" : deleteTarget?.kind === "conversation" ? "cette conversation" : "ce message"} ?`}
        message={`Cette action est irréversible : ${deleteTarget?.label ?? ""}`}
        confirmLabel="Supprimer"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </section>
  );
}
