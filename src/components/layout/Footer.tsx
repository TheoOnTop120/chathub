import { Link } from "react-router-dom";
import "./Footer.css";

export function Footer() {
  return (
    <footer className="app-footer">
      <span>ChatHub · démonstration locale</span>
      <nav aria-label="Informations légales">
        <Link to="/mentions-legales">Mentions légales</Link>
        <Link to="/confidentialite">Confidentialité</Link>
      </nav>
    </footer>
  );
}
