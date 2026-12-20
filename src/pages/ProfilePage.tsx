import { useContext, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { AppContext } from "../contexts/AppContext";
import { useToast } from "../hooks/useToast";
import { apiClient } from "../services/apiClient";

export function ProfilePage() {
  const ctx = useContext(AppContext)!;
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState(ctx.user.displayName);
  const [username, setUsername] = useState(ctx.user.username);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const { user } = await apiClient.updateProfile({ displayName, username });
      ctx.setUser(user);
      setEditing(false);
      showToast({ type: "success", message: "Profil mis à jour." });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Mise à jour impossible.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="profile-page" aria-label="Profil du compte">
      <header className="profile-page__header">
        <button type="button" className="chat-back" onClick={() => navigate("/discussions")}>
          Retour
        </button>
        <h1 className="profile-page__title">Profil</h1>
      </header>
      <div className="profile-card">
        <div className="profile-card__avatar" aria-hidden="true">
          <span>{ctx.user.displayName.slice(0, 2).toUpperCase()}</span>
        </div>
        <div className="profile-card__info">
          <h2 className="profile-card__name">{ctx.user.displayName}</h2>
          <span className="profile-card__username">@{ctx.user.username}</span>
          <p>{ctx.user.email}</p>
          <span className="profile-card__status-label">
            {ctx.user.role === "admin" ? "Administrateur" : "Utilisateur"}
            {ctx.user.isActive ? " · Actif" : " · Désactivé"}
          </span>
        </div>
        {!editing && (
          <button
            type="button"
            className="btn ghost"
            onClick={() => {
              setDisplayName(ctx.user.displayName);
              setUsername(ctx.user.username);
              setEditing(true);
            }}
          >
            Modifier le profil
          </button>
        )}
      </div>
      {editing && (
        <form className="profile-edit__form" onSubmit={(event) => void saveProfile(event)}>
          <label className="field">
            <span>Nom d&apos;affichage</span>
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
          {error && (
            <p className="account-error" role="alert">
              {error}
            </p>
          )}
          <div className="profile-edit__actions">
            <button type="submit" className="btn" disabled={saving}>
              {saving ? "Enregistrement…" : "Enregistrer"}
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => setEditing(false)}>
              Annuler
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
