import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { loadPublicConfig, type PublicConfig } from "../../lib/publicConfig";

export function LegalPage({ kind }: { kind?: "mentions" | "confidentialite" } = {}) {
  const [config, setConfig] = useState<PublicConfig | null>(null);

  useEffect(() => {
    let active = true;
    void loadPublicConfig().then((value) => {
      if (active) setConfig(value);
    });
    return () => {
      active = false;
    };
  }, []);

  const email = config?.contactEmail;

  return (
    <div className="home-page legal-page">
      <a className="home-skip" href="#legal-main">
        Aller au contenu
      </a>
      <header className="home-header">
        <Link className="home-brand" to="/" aria-label="ChatHub, accueil">
          <span className="home-brand__mark" aria-hidden="true">
            ◈
          </span>
          <span>ChatHub</span>
        </Link>
        <nav className="home-nav" aria-label="Navigation principale">
          <Link className="home-nav__login" to="/">
            Accueil
          </Link>
        </nav>
      </header>

      <main className="legal-main" id="legal-main">
        <p className="dashboard-eyebrow">Informations légales</p>
        <h1>
          {kind === "mentions"
            ? "Mentions légales"
            : kind === "confidentialite"
              ? "Confidentialité"
              : "Mentions légales et confidentialité"}
        </h1>

        <nav className="legal-main__nav" aria-label="Sommaire">
          <a href="#mentions-legales">Mentions légales</a>
          <a href="#confidentialite">Confidentialité</a>
        </nav>

        <section id="mentions-legales" className="legal-section">
          <h2>Mentions légales</h2>
          <h3>Éditeur du site</h3>
          <p>
            {config?.ownerName ?? "Chargement des informations légales…"}
            {config?.postalAddress ? (
              <>
                <br />
                {config.postalAddress}
              </>
            ) : null}
            {email ? (
              <>
                <br />
                Contact : <a href={`mailto:${email}`}>{email}</a>
              </>
            ) : null}
          </p>
          <h3>Hébergement</h3>
          <p>
            {config?.hostName ?? "—"}
            {config?.hostAddress ? (
              <>
                <br />
                {config.hostAddress}
              </>
            ) : null}
          </p>
          <h3>Application</h3>
          <p>
            {config?.siteName ?? "ChatHub"} est une application de messagerie privée installable
            (PWA). Les comptes sont créés par l&apos;administrateur et les conversations sont
            enregistrées sur le serveur de l&apos;instance.
          </p>
          <h3>Propriété intellectuelle</h3>
          <p>
            L&apos;interface utilise des polices Geist distribuées sous licence SIL Open Font
            License 1.1 et des bibliothèques open source dont les licences sont conservées dans le
            dépôt du projet (section « Composants tiers » du README).
          </p>
        </section>

        <section id="confidentialite" className="legal-section">
          <h2>Confidentialité</h2>
          <h3>Données collectées</h3>
          <p>
            Pour fonctionner, le service enregistre votre adresse e-mail, votre identifiant, votre
            nom affiché, vos conversations et vos messages. Un cookie de session (HttpOnly,
            SameSite=Lax) est déposé pour maintenir la connexion.
          </p>
          <h3>Finalités et conservation</h3>
          <p>
            Ces données servent uniquement à fournir le service de messagerie. Elles sont conservées
            sur le serveur de l&apos;instance et peuvent être supprimées par l&apos;administrateur.
            Les préférences d&apos;interface restent stockées{" "}
            {config?.dataLocation ?? "localement dans le navigateur"}.
          </p>
          <h3>Cookies, traceurs et services tiers</h3>
          <p>
            Aucun cookie publicitaire ou traceur n&apos;est utilisé. Aucune police, image ou script
            n&apos;est chargé depuis un service tiers. Le service worker de la PWA met en cache les
            ressources sur votre appareil.
          </p>
          <h3>Journaux du serveur</h3>
          <p>
            Le serveur peut enregistrer des journaux d&apos;accès contenant votre adresse IP à des
            fins de sécurité et de diagnostic.
          </p>
          <h3>Vos droits</h3>
          <p>
            Vous pouvez demander la consultation, la correction ou la suppression de vos données en
            écrivant à{" "}
            {email ? (
              <a href={`mailto:${email}`}>{email}</a>
            ) : (
              "l'adresse de contact indiquée dans les mentions légales"
            )}{" "}
            .
          </p>
        </section>
      </main>

      <footer className="home-footer">
        <span>
          © ChatHub <span className="home-footer__sep">·</span> Projet en développement
        </span>
        <Link to="/">Retour à l&apos;accueil</Link>
      </footer>
    </div>
  );
}
