import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { loadPublicConfig, type PublicConfig } from "../../lib/publicConfig";
import "./LegalPage.css";

type LegalKind = "mentions" | "confidentialite";

const titles: Record<LegalKind, string> = {
  mentions: "Mentions légales",
  confidentialite: "Confidentialité",
};

export function LegalPage({ kind, onBack }: { kind: LegalKind; onBack?: () => void }) {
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

  const other: LegalKind = kind === "mentions" ? "confidentialite" : "mentions";
  const email = config?.contactEmail;

  return (
    <article className="legal-page">
      <header className="legal-page__header">
        {onBack && (
          <Link to="/" className="legal-page__back" onClick={onBack} aria-label="Retour">
            ←
          </Link>
        )}
        <h1>{titles[kind]}</h1>
      </header>

      {kind === "mentions" ? (
        <>
          <section>
            <h2>Éditeur du site</h2>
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
          </section>
          <section>
            <h2>Hébergement</h2>
            <p>
              {config?.hostName ?? "—"}
              {config?.hostAddress ? (
                <>
                  <br />
                  {config.hostAddress}
                </>
              ) : null}
            </p>
          </section>
          <section>
            <h2>Application</h2>
            <p>
              {config?.siteName ?? "ChatHub"} est une application de messagerie installable (PWA),
              accessible via un navigateur web. Dans cette version de démonstration, les données
              sont conservées localement dans le navigateur ; aucun compte ni message n&apos;est
              transmis à un serveur de messagerie.
            </p>
          </section>
          <section>
            <h2>Propriété intellectuelle</h2>
            <p>
              L&apos;interface utilise des polices Geist distribuées sous licence SIL Open Font
              License 1.1 et des bibliothèques open source dont les licences sont conservées dans le
              dépôt du projet (fichier THIRD_PARTY_NOTICES.md). Les autres éléments sont la
              propriété de l&apos;éditeur ou de leurs auteurs respectifs.
            </p>
          </section>
        </>
      ) : (
        <>
          <section>
            <h2>Données collectées</h2>
            <p>
              Cette démonstration ne demande pas de compte et n&apos;envoie aucun message à un
              serveur. Les conversations, messages, contacts, groupes, notifications, préférences et
              informations de profil que vous saisissez sont enregistrés uniquement dans le stockage
              local de votre navigateur ({config?.dataLocation ?? "localStorage"}).
            </p>
          </section>
          <section>
            <h2>Finalités et conservation</h2>
            <p>
              Ces données servent uniquement à afficher l&apos;interface de démonstration. Elles
              restent sur votre appareil jusqu&apos;à ce que vous les supprimiez via le bouton «
              Réinitialiser les données de démonstration » (Paramètres) ou via les paramètres de
              votre navigateur. Aucune durée de conservation serveur n&apos;est appliquée, car
              aucune donnée n&apos;est transmise à l&apos;application.
            </p>
          </section>
          <section>
            <h2>Cookies, traceurs et services tiers</h2>
            <p>
              Aucun cookie publicitaire ou traceur n&apos;est utilisé. Aucune police, image ou
              script n&apos;est chargé depuis un service tiers : les ressources sont servies par le
              site lui-même. Le service worker de la PWA met en cache les ressources sur votre
              appareil pour permettre un fonctionnement hors ligne.
            </p>
          </section>
          <section>
            <h2>Journaux du serveur</h2>
            <p>
              Le serveur web peut enregistrer des journaux d&apos;accès contenant votre adresse IP à
              des fins de sécurité et de diagnostic. Pour toute question relative à ces données,
              contactez l&apos;éditeur à l&apos;adresse indiquée dans les mentions légales.
            </p>
          </section>
          <section>
            <h2>Vos droits</h2>
            <p>
              Vous pouvez consulter, corriger ou supprimer à tout moment les données locales via
              l&apos;interface ou les paramètres du navigateur. Pour exercer un droit relatif aux
              éventuelles données de connexion, écrivez à{" "}
              {email ? (
                <a href={`mailto:${email}`}>{email}</a>
              ) : (
                "l'adresse de contact indiquée dans les mentions légales"
              )}
              .
            </p>
          </section>
        </>
      )}

      <nav className="legal-page__nav" aria-label="Informations légales">
        <Link to={other === "mentions" ? "/mentions-legales" : "/confidentialite"}>
          {titles[other]}
        </Link>
      </nav>
    </article>
  );
}
