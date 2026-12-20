import { Link } from "react-router-dom";
import { IconMessage, IconUsers } from "../components/ui/Icon";

export function HomePage() {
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
          <a href="#espace">Le service</a>
          <Link className="home-nav__action" to="/connexion">
            Se connecter <span aria-hidden="true">↗</span>
          </Link>
        </nav>
      </header>

      <main id="home-main" className="home-main">
        <section className="home-hero" aria-labelledby="home-title">
          <div className="home-copy">
            <p className="home-eyebrow">
              <span /> Messagerie privée
            </p>
            <h1 id="home-title">
              ChatHub, vos conversations
              <br />
              dans un espace <span>privé.</span>
            </h1>
            <p className="home-lead">
              Échangez en tête-à-tête et retrouvez vos messages depuis votre compte.
            </p>
            <div className="home-actions">
              <Link className="home-primary" to="/connexion">
                <IconMessage size={18} />
                Se connecter
              </Link>
              <a className="home-secondary" href="#espace">
                À propos du service <span aria-hidden="true">↓</span>
              </a>
            </div>
            <p className="home-note">
              Les comptes sont créés par l&apos;administrateur de l&apos;instance.
            </p>
          </div>

          <div className="home-identity" aria-hidden="true">
            <span className="home-identity__mark">
              <IconMessage size={38} />
            </span>
            <span className="home-identity__name">ChatHub</span>
            <span className="home-identity__line" />
            <span className="home-identity__caption">Messagerie de votre instance</span>
          </div>
        </section>

        <section className="home-highlights" id="espace" aria-label="Le service">
          <div className="home-highlight">
            <span className="home-highlight__icon home-highlight__icon--mint">
              <IconMessage size={19} />
            </span>
            <span>
              <strong>Conversations privées</strong>
              <small>Des échanges enregistrés sur le serveur de l&apos;instance.</small>
            </span>
          </div>
          <div className="home-highlight">
            <span className="home-highlight__icon home-highlight__icon--coral">
              <IconUsers size={20} />
            </span>
            <span>
              <strong>Comptes maîtrisés</strong>
              <small>L&apos;administrateur gère les accès à la messagerie.</small>
            </span>
          </div>
        </section>
      </main>

      <footer className="home-footer">
        <span>
          © ChatHub <span className="home-footer__sep">·</span> Messagerie privée
        </span>
        <nav aria-label="Informations légales">
          <Link to="/mentions-legales">Mentions légales</Link>
          <Link to="/confidentialite">Confidentialité</Link>
        </nav>
      </footer>
    </div>
  );
}
