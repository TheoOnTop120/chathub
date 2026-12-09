import { useState, type FormEvent } from "react";
import { useDialogA11y } from "./useDialogA11y";
import { apiClient } from "../../services/apiClient";

export function PasswordChangeDialog({ onDone }: { onDone: () => void }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { dialogRef, titleId, descriptionId } = useDialogA11y({
    open: true,
    onClose: () => {},
  });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await apiClient.changePassword(currentPassword, newPassword);
      onDone();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Le mot de passe n'a pas pu être modifié.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="confirm-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
    >
      <div className="confirm-dialog password-dialog">
        <h3 id={titleId} className="confirm-dialog__title">
          Choisissez votre mot de passe
        </h3>
        <p id={descriptionId} className="confirm-dialog__message">
          Pour protéger votre compte, remplacez le mot de passe temporaire fourni par
          l&apos;administrateur. 12 caractères minimum.
        </p>
        <form className="account-form" onSubmit={handleSubmit}>
          <label className="account-field">
            <span>Mot de passe temporaire</span>
            <input
              autoComplete="current-password"
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
              type="password"
              value={currentPassword}
            />
          </label>
          <label className="account-field">
            <span>Nouveau mot de passe</span>
            <input
              autoComplete="new-password"
              minLength={12}
              onChange={(event) => setNewPassword(event.target.value)}
              required
              type="password"
              value={newPassword}
            />
            <small>12 caractères minimum.</small>
          </label>
          {error && (
            <p className="account-error" role="alert">
              {error}
            </p>
          )}
          <button className="home-primary account-submit" disabled={busy} type="submit">
            {busy ? "Enregistrement…" : "Enregistrer mon mot de passe"}
          </button>
        </form>
      </div>
    </div>
  );
}
