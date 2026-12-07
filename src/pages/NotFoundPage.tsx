import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <div className="notfound">
      <div className="nf-code">404</div>
      <h1>Page introuvable</h1>
      <p className="lead">La page que vous cherchez n&apos;existe pas ou a été déplacée.</p>
      <div className="actions">
        <Link to="/discussions" className="btn">
          Ouvrir les discussions
        </Link>
      </div>
    </div>
  );
}
