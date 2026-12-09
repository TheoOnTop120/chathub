import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ApiError, apiClient } from "../services/apiClient";
import { IconMessage } from "../components/ui/Icon";
import "../styles/home.css";
import "../styles/account.css";

type AuthMode = "login" | "register";

export function AuthPage({ mode }: { mode: AuthMode }) {
  const isRegister = mode === "register";
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (isRegister) {
        await apiClient.register({ email, username, displayName, password });
      } else {
        await apiClient.login({ email, password });
      }
      navigate("/dashboard", { replace: true });
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Le serveur est indisponible. Réessayez dans un instant.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="home-page account-page">
      <a className="home-skip" href="#account-main">
        Aller au formulaire
      </a>
      <header className="home-header">
        <Link className="home-brand" to="/" aria-label="ChatHub, accueil">
          <span className="home-brand__mark" aria-hidden="true">
            <IconMessage size={19} />
          </span>
          <span>ChatHub</span>
        </Link>
        <nav className="home-nav" aria-label="Navigation du compte">
          <Link className="home-nav__login" to={isRegister ? "/connexion" : "/inscription"}>
            {isRegister ? "Se connecter" : "Créer un compte"}
          </Link>
        </nav>
      </header>

      <main className="account-main" id="account-main">
        <p className="account-eyebrow">
          <span /> Espace personnel
        </p>
        <section className="account-card" aria-labelledby="account-title">
          <h1 id="account-title">{isRegister ? "Créer votre compte" : "Content de vous revoir"}</h1>
          <p className="account-intro">
            {isRegister
              ? "Quelques détails et votre espace de discussion sera prêt."
              : "Connectez-vous pour retrouver votre espace et vos conversations."}
          </p>

          <form className="account-form" onSubmit={handleSubmit}>
            {isRegister && (
              <>
                <label className="account-field">
                  <span>Nom affiché</span>
                  <input
                    autoComplete="name"
                    maxLength={60}
                    name="displayName"
                    onChange={(event) => setDisplayName(event.target.value)}
                    required
                    value={displayName}
                  />
                </label>
                <label className="account-field">
                  <span>Identifiant</span>
                  <input
                    autoComplete="username"
                    maxLength={20}
                    minLength={3}
                    name="username"
                    onChange={(event) => setUsername(event.target.value)}
                    pattern="[A-Za-z0-9_]+"
                    required
                    title="3 à 20 caractères : lettres, chiffres et underscore."
                    value={username}
                  />
                  <small>3 à 20 caractères, lettres, chiffres ou underscore.</small>
                </label>
              </>
            )}
            <label className="account-field">
              <span>Adresse e-mail</span>
              <input
                autoComplete="email"
                maxLength={254}
                name="email"
                onChange={(event) => setEmail(event.target.value)}
                required
                type="email"
                value={email}
              />
            </label>
            <label className="account-field">
              <span>Mot de passe</span>
              <input
                autoComplete={isRegister ? "new-password" : "current-password"}
                maxLength={128}
                minLength={isRegister ? 12 : 1}
                name="password"
                onChange={(event) => setPassword(event.target.value)}
                required
                type="password"
                value={password}
              />
              {isRegister && <small>12 caractères minimum.</small>}
            </label>

            {error && (
              <p className="account-error" role="alert">
                {error}
              </p>
            )}
            <button className="home-primary account-submit" disabled={submitting} type="submit">
              {submitting
                ? "Connexion au serveur…"
                : isRegister
                  ? "Créer mon compte"
                  : "Se connecter"}
            </button>
          </form>

          <p className="account-switch">
            {isRegister ? "Vous avez déjà un compte ?" : "Nouveau sur ChatHub ?"}{" "}
            <Link to={isRegister ? "/connexion" : "/inscription"}>
              {isRegister ? "Se connecter" : "Créer un compte"}
            </Link>
          </p>
        </section>
        <Link className="account-home-link" to="/">
          Retour à l&apos;accueil
        </Link>
      </main>
    </div>
  );
}
