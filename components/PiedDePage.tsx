import { Marque } from "@/components/Ekonting";
import { version } from "@/package.json";

/* Le cours a son propre script : on y entre par un chargement complet, donc par de simples liens. */
export default function PiedDePage() {
  return (
    <footer className="pied field">
      <div className="pied-grille">
        <div>
          <p className="marque">
            <Marque />
            Ekonting
          </p>
          <p>La guitare pas à pas, et les chants de chorale voix par voix.</p>
        </div>
        <nav aria-label="Bas de page">
          <a href="/cours">Le cours de guitare</a>
          <a href="/cours#dechiffrer">Déchiffrer une partition</a>
          <a href="/abonnement">Premium</a>
          <a href="/compte">Mon compte</a>
        </nav>
        <div className="danytech">
          <p>
            Conçu et développé par <strong>Danytech</strong>
          </p>
          <p>Dakar, Sénégal</p>
        </div>
      </div>
      <p className="pied-fin">
        <span>© 2026 Danytech</span>
        <span>Version {version}</span>
      </p>
    </footer>
  );
}
