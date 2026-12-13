import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { IconMessage } from "../components/ui/Icon";
import { PasswordChangeDialog } from "../components/ui/PasswordChangeDialog";
import { apiClient } from "../services/apiClient";

export function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [mustChangePassword, setMustChangePassword] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { user } = await apiClient.login({ email, password });
      if (user.mustChangePassword) {
        setMustChangePassword(true);
      } else {
        navigate("/discussions", { replace: true });
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : "La connexion n'a pas pu aboutir.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="home-page account-page">
      <a className="home-skip" href="#login-main">
        Aller au contenu
      </a>
      <header className="home-header">
        <Link className="home-brand" to="/" aria-label="ChatHub, accueil">
          <span className="home-brand__mark" aria-hidden="true">
            <IconMessage size={19} />
          </span>
          <span>ChatHub</span>
        </Link>
        <nav className="home-nav" aria-label="Navigation principale">
          <Link className="home-nav__login" to="/">
            Accueil
          </Link>
        </nav>
      </header>

      <main className="account-main" id="login-main">
        <p className="account-eyebrow">
          <span /> Espace privé
        </p>
        <div className="account-card">
          <h1>Connexion</h1>
          <p className="account-intro">Retrouvez vos conversations sur cette instance.</p>
          <form className="account-form" onSubmit={handleSubmit}>
            <label className="account-field">
              <span>Adresse e-mail</span>
              <input
                autoComplete="email"
                onChange={(event) => setEmail(event.target.value)}
                required
                type="email"
                value={email}
              />
            </label>
            <label className="account-field">
              <span>Mot de passe</span>
              <input
                autoComplete="current-password"
                onChange={(event) => setPassword(event.target.value)}
                required
                type="password"
                value={password}
              />
            </label>
            {error && (
              <p className="account-error" role="alert">
                {error}
              </p>
            )}
            <button className="home-primary account-submit" disabled={busy} type="submit">
              {busy ? "Connexion…" : "Se connecter"}
            </button>
          </form>
          <p className="account-switch">
            Les comptes sont créés par l&apos;administrateur de l&apos;instance.
          </p>
        </div>
        <Link className="account-home-link" to="/">
          Retour à l&apos;accueil
        </Link>
      </main>

      <footer className="home-footer">
        <span>
          © ChatHub <span className="home-footer__sep">·</span> Messagerie privée
        </span>
        <Link to="/mentions-legales">Mentions légales</Link>
      </footer>

      {mustChangePassword && (
        <PasswordChangeDialog onDone={() => navigate("/discussions", { replace: true })} />
      )}
    </div>
  );
}
