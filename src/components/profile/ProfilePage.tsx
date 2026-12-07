import { useRef, useState } from "react";
import { Avatar } from "../ui/Avatar";
import { useDialogA11y } from "../ui/useDialogA11y";
import type { UserProfile, AvailabilityStatus } from "../../types/profile";
import "./ProfilePage.css";

const STATUS_OPTIONS: { value: AvailabilityStatus; label: string }[] = [
  { value: "online", label: "En ligne" },
  { value: "away", label: "Absent" },
  { value: "busy", label: "Occupé" },
  { value: "offline", label: "Hors ligne" },
];

const STATUS_COLOR: Record<AvailabilityStatus, string> = {
  online: "var(--ok)",
  away: "var(--warn)",
  busy: "var(--bad)",
  offline: "var(--text-3)",
};

interface ProfilePageProps {
  profile: UserProfile;
  onUpdate: (profile: UserProfile) => void;
  onBack?: () => void;
  showBack?: boolean;
}

export function ProfilePage({ profile, onUpdate, onBack, showBack }: ProfilePageProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [errors, setErrors] = useState<{ displayName?: string; username?: string; bio?: string }>(
    {},
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  const startEdit = () => {
    setDraft(profile);
    setErrors({});
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setErrors({});
  };

  const { dialogRef, titleId, descriptionId } = useDialogA11y({
    open: editing,
    onClose: cancelEdit,
  });

  const validate = (): boolean => {
    const next: typeof errors = {};
    if (!draft.displayName.trim()) next.displayName = "Le nom d'affichage est requis.";
    if (!draft.username.trim()) next.username = "Le nom d'utilisateur est requis.";
    else if (!/^[a-z0-9_]{3,20}$/i.test(draft.username.trim()))
      next.username = "3 à 20 caractères : lettres, chiffres, underscore.";
    if (draft.bio.length > 160) next.bio = "La biographie ne doit pas dépasser 160 caractères.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const saveEdit = () => {
    if (!validate()) return;
    onUpdate({
      ...draft,
      displayName: draft.displayName.trim(),
      username: draft.username.trim(),
    });
    setEditing(false);
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      setDraft((d) => ({ ...d, avatarDataUrl: String(reader.result) }));
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const avatarInitials = profile.displayName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <section className="profile-page" aria-label="Profil utilisateur">
      <header className="profile-page__header">
        {showBack && (
          <button type="button" className="chat-back" onClick={onBack} aria-label="Retour">
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
        )}
        <div className="page-heading">
          <p className="page-eyebrow">Compte</p>
          <h1 className="profile-page__title">Profil</h1>
        </div>
      </header>

      <div className="profile-card">
        <div className="profile-card__avatar">
          {profile.avatarDataUrl ? (
            <img src={profile.avatarDataUrl} alt={`Avatar de ${profile.displayName}`} />
          ) : (
            <Avatar initials={avatarInitials} color="var(--accent)" size="lg" />
          )}
          <span
            className="profile-card__status"
            style={{ background: STATUS_COLOR[profile.status] }}
            aria-hidden="true"
          />
        </div>
        <div className="profile-card__info">
          <h2 className="profile-card__name">{profile.displayName}</h2>
          <span className="profile-card__username">@{profile.username}</span>
          <p className="profile-card__bio">{profile.bio || "Aucune biographie."}</p>
          <span className="profile-card__status-label">
            {STATUS_OPTIONS.find((s) => s.value === profile.status)?.label}
          </span>
        </div>
        <button type="button" className="btn ghost" onClick={startEdit}>
          Modifier le profil
        </button>
      </div>

      {editing && (
        <div
          ref={dialogRef}
          tabIndex={-1}
          className="profile-edit"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
        >
          <h2 id={titleId} className="profile-edit__title">
            Modifier le profil
          </h2>
          <p id={descriptionId} className="sr-only">
            Modifiez vos informations, puis enregistrez ou annulez.
          </p>
          <form
            className="profile-edit__form"
            onSubmit={(e) => {
              e.preventDefault();
              saveEdit();
            }}
          >
            <div className="profile-edit__avatar">
              {draft.avatarDataUrl ? (
                <img src={draft.avatarDataUrl} alt="Aperçu de l'avatar" />
              ) : (
                <Avatar
                  initials={
                    draft.displayName
                      .split(" ")
                      .map((p) => p[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase() || "?"
                  }
                  color="var(--accent)"
                  size="lg"
                />
              )}
              <div className="profile-edit__avatar-actions">
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Choisir une image
                </button>
                {draft.avatarDataUrl && (
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => setDraft((d) => ({ ...d, avatarDataUrl: null }))}
                  >
                    Retirer
                  </button>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={handleFile}
              />
            </div>

            <label className="field">
              <span>Nom d&apos;affichage</span>
              <input
                type="text"
                value={draft.displayName}
                onChange={(e) => setDraft((d) => ({ ...d, displayName: e.target.value }))}
                aria-invalid={!!errors.displayName}
              />
              {errors.displayName && <span className="field-error">{errors.displayName}</span>}
            </label>

            <label className="field">
              <span>Nom d&apos;utilisateur</span>
              <input
                type="text"
                value={draft.username}
                onChange={(e) => setDraft((d) => ({ ...d, username: e.target.value }))}
                aria-invalid={!!errors.username}
              />
              {errors.username && <span className="field-error">{errors.username}</span>}
            </label>

            <label className="field">
              <span>Biographie</span>
              <textarea
                rows={3}
                value={draft.bio}
                onChange={(e) => setDraft((d) => ({ ...d, bio: e.target.value }))}
                aria-invalid={!!errors.bio}
              />
              <span className="field-counter">{draft.bio.length}/160</span>
              {errors.bio && <span className="field-error">{errors.bio}</span>}
            </label>

            <label className="field">
              <span>Statut de disponibilité</span>
              <select
                value={draft.status}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, status: e.target.value as AvailabilityStatus }))
                }
              >
                {STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="profile-edit__actions">
              <button type="submit" className="btn">
                Enregistrer
              </button>
              <button type="button" className="btn btn--ghost" onClick={cancelEdit}>
                Annuler
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
