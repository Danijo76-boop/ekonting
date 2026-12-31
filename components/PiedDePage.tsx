import { connection } from "next/server";
import { Marque } from "@/components/Ekonting";
import { reglages } from "@/lib/serveur/reglages";
import { version } from "@/package.json";

/* Le cours a son propre script : on y entre par un chargement complet, donc par de simples liens. */
export default async function PiedDePage() {
  await connection(); // les réglages se lisent à chaque visite, jamais à la compilation
  const r = await reglages();
  return (
    <footer className="pied field">
      <div className="pied-grille">
        <div>
          <p className="marque">
            <Marque />
            Ekonting
          </p>
          {r.slogan && <p>{r.slogan}</p>}
        </div>
        <nav aria-label="Bas de page">
          <a href="/cours">Le cours de guitare</a>
          <a href="/cours#dechiffrer">Déchiffrer une partition</a>
          <a href="/abonnement">Premium</a>
          <a href="/compte">Mon compte</a>
        </nav>
        <div className="danytech">
          {r.concepteur && (
            <p>
              Conçu et développé par <strong>{r.concepteur}</strong>
            </p>
          )}
          {r.ville && <p>{r.ville}</p>}
          {r.telephone && (
            <p>
              Téléphone : <a href={`tel:${r.telephone.replace(/[^\d+]/g, "")}`}>{r.telephone}</a>
            </p>
          )}
          {r.whatsapp && (
            <p>
              WhatsApp : <a href={`https://wa.me/${r.whatsapp.replace(/\D/g, "")}`}>{r.whatsapp}</a>
            </p>
          )}
          {r.email && (
            <p>
              <a href={`mailto:${r.email}`}>{r.email}</a>
            </p>
          )}
          {r.siteWeb && (
            <p>
              <a href={r.siteWeb} rel="noopener">
                {r.siteWeb.replace(/^https:\/\/|\/$/g, "")}
              </a>
            </p>
          )}
        </div>
      </div>
      <p className="pied-fin">
        <span>© 2026 {r.concepteur || "Ekonting"}</span>
        <span>Version {version}</span>
      </p>
    </footer>
  );
}
