import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ApiError, apiClient } from "../services/apiClient";
import { IconMessage, IconUsersGroup } from "../components/ui/Icon";
import "../styles/home.css";
import "../styles/account.css";

const previewConversations = [
  {
    initials: "AM",
    name: "Alice Martin",
    message: "On se retrouve vers 18h ?",
    time: "14:32",
    active: true,
  },
  { initials: "MD", name: "Marc Dubois", message: "Je t'envoie ça ce soir", time: "13:08" },
  { initials: "WK", name: "Week-end", message: "Camille : parfait pour moi !", time: "Hier" },
];

export function HomePage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    void apiClient
      .currentUser()
      .then(() => {
        if (active) navigate("/app", { replace: true });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [navigate]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await apiClient.login({ email, password });
      navigate("/app", { replace: true });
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
          <Link className="home-nav__login" to="/legal#confidentialite">
            Confidentialité
          </Link>
        </nav>
      </header>

      <main id="home-main" className="home-main">
        <section className="home-hero" aria-labelledby="home-title">
          <div className="home-copy">
            <p className="home-eyebrow">
              <span /> Messagerie privée auto-hébergée
            </p>
            <h1 id="home-title">
              Les conversations
              <br />
              font le <span>lien.</span>
            </h1>
            <p className="home-lead">
              Un espace sobre pour retrouver vos échanges privés, rechercher un contact et écrire
              depuis n&apos;importe quel appareil.
            </p>

            <form className="account-form home-login" onSubmit={handleSubmit}>
              <label className="account-field">
                <span>Adresse e-mail</span>
                <input
                  autoComplete="email"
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
                  autoComplete="current-password"
                  name="password"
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
              <button className="home-primary account-submit" disabled={submitting} type="submit">
                {submitting ? "Connexion au serveur…" : "Se connecter"}
              </button>
            </form>
            <p className="home-note">
              Les comptes sont créés par l&apos;administrateur. Contactez-le pour obtenir un accès.
            </p>
          </div>

          <div className="home-preview" aria-label="Aperçu de l'interface ChatHub">
            <div className="preview-window">
              <div className="preview-topbar">
                <div className="preview-lights" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </div>
                <span>
                  ChatHub <span className="preview-topbar__slash">/</span> Discussions
                </span>
                <span className="preview-online">
                  <i /> En ligne
                </span>
              </div>
              <div className="preview-body">
                <aside className="preview-sidebar" aria-label="Exemples de conversations">
                  <div className="preview-sidebar__head">
                    <strong>Messages</strong>
                    <span>＋</span>
                  </div>
                  <div className="preview-search">
                    ⌕ <span>Rechercher</span>
                  </div>
                  {previewConversations.map((conversation) => (
                    <div
                      className={`preview-contact${conversation.active ? " is-active" : ""}`}
                      key={conversation.name}
                    >
                      <span
                        className={`preview-avatar preview-avatar--${conversation.initials.toLowerCase()}`}
                      >
                        {conversation.initials}
                      </span>
                      <span className="preview-contact__copy">
                        <strong>{conversation.name}</strong>
                        <small>{conversation.message}</small>
                      </span>
                      <time>{conversation.time}</time>
                    </div>
                  ))}
                </aside>
                <section className="preview-chat" aria-label="Exemple de discussion">
                  <div className="preview-chat__head">
                    <span className="preview-avatar preview-avatar--am">AM</span>
                    <span>
                      <strong>Alice Martin</strong>
                      <small>Active maintenant</small>
                    </span>
                    <span className="preview-chat__more" aria-hidden="true">
                      ···
                    </span>
                  </div>
                  <div className="preview-messages">
                    <div className="preview-day">AUJOURD&apos;HUI</div>
                    <div className="preview-bubble preview-bubble--in">
                      Tu as vu les photos du week-end ?<time>14:29</time>
                    </div>
                    <div className="preview-bubble preview-bubble--out">
                      Oui, elles sont super ! Je te les partage ce soir.
                      <time>
                        14:30 <span>✓✓</span>
                      </time>
                    </div>
                    <div className="preview-bubble preview-bubble--in">
                      On se retrouve vers 18h ?<time>14:32</time>
                    </div>
                  </div>
                  <div className="preview-compose">
                    <span>Écrire un message...</span>
                    <b aria-hidden="true">↑</b>
                  </div>
                </section>
              </div>
            </div>
            <div className="preview-caption">
              <span>01</span> Un aperçu de votre espace de discussion
            </div>
          </div>
        </section>

        <section className="home-highlights" id="espace" aria-label="Fonctionnalités">
          <div className="home-highlight">
            <span className="home-highlight__icon home-highlight__icon--mint">
              <IconMessage size={19} />
            </span>
            <span>
              <strong>En tête-à-tête</strong>
              <small>Vos messages privés, persistés sur le serveur.</small>
            </span>
          </div>
          <div className="home-highlight">
            <span className="home-highlight__icon home-highlight__icon--coral">
              <IconUsersGroup size={20} />
            </span>
            <span>
              <strong>Recherche de comptes</strong>
              <small>Trouvez un membre pour démarrer un échange.</small>
            </span>
          </div>
          <div className="home-highlight">
            <span className="home-highlight__icon home-highlight__icon--yellow">✦</span>
            <span>
              <strong>Installable</strong>
              <small>Une PWA sobre, disponible sur votre appareil.</small>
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
