import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { IconBell, IconMessage, IconUsersGroup } from '../components/ui/Icon';
import { apiClient } from '../services/apiClient';

export function HomePage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await apiClient.login({ email: email.trim(), password });
      navigate('/app');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'La connexion a échoué.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="home-page">
      <a className="home-skip" href="#home-main">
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
          <a href="#espace">L&apos;espace</a>
          <a className="home-nav__login" href="#login">
            Se connecter
          </a>
          <a className="home-nav__action" href="#account-info">
            Obtenir un compte <span aria-hidden="true">↗</span>
          </a>
        </nav>
      </header>

      <main id="home-main" className="home-main">
        <section className="home-hero" aria-labelledby="home-title">
          <div className="home-copy">
            <p className="home-eyebrow">
              <span /> Vos conversations, au même endroit
            </p>
            <h1 id="home-title">
              Les conversations
              <br />
              font le <span>lien.</span>
            </h1>
            <p className="home-lead">
              Un espace simple pour retrouver vos discussions, vos groupes et les petits messages
              qui comptent.
            </p>
          </div>

          <section className="home-login" id="login" aria-labelledby="login-title">
            <p className="account-eyebrow">
              <span /> Votre espace ChatHub
            </p>
            <h2 id="login-title">Ravi de vous retrouver.</h2>
            <p className="account-intro">Connectez-vous avec les identifiants de votre compte.</p>
            <form className="account-form" onSubmit={login}>
              <label className="account-field">
                Adresse e-mail
                <input
                  autoComplete="email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </label>
              <label className="account-field">
                Mot de passe
                <input
                  autoComplete="current-password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </label>
              {error && (
                <p className="account-error" role="alert">
                  {error}
                </p>
              )}
              <button className="home-primary account-submit" type="submit" disabled={busy}>
                {busy ? 'Connexion…' : 'Se connecter'}
              </button>
            </form>
            <p className="account-switch" id="account-info">
              Pas encore de compte ? Les accès sont fournis par l&apos;administrateur.
            </p>
          </section>
        </section>

        <section className="home-highlights" id="espace" aria-label="Fonctionnalités">
          <div className="home-highlight">
            <span className="home-highlight__icon home-highlight__icon--mint">
              <IconMessage size={19} />
            </span>
            <span>
              <strong>En tête-à-tête</strong>
              <small>Retrouvez le fil de vos échanges.</small>
            </span>
          </div>
          <div className="home-highlight">
            <span className="home-highlight__icon home-highlight__icon--coral">
              <IconUsersGroup size={20} />
            </span>
            <span>
              <strong>En groupe</strong>
              <small>Les discussions à plusieurs, au même endroit.</small>
            </span>
          </div>
          <div className="home-highlight">
            <span className="home-highlight__icon home-highlight__icon--yellow">
              <IconBell size={19} />
            </span>
            <span>
              <strong>Au bon moment</strong>
              <small>Un aperçu clair de ce qui vous attend.</small>
            </span>
          </div>
        </section>
      </main>

      <footer className="home-footer">
        <span>
          © ChatHub <span className="home-footer__sep">·</span> Projet en développement
        </span>
        <nav aria-label="Informations légales">
          <Link to="/legal#mentions-legales">Mentions légales</Link>
          <Link to="/legal#confidentialite">Confidentialité</Link>
        </nav>
      </footer>
    </div>
  );
}
