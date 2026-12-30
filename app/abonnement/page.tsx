import type { Metadata } from "next";
import { BoutonPayer } from "@/components/Actions";
import Entete from "@/components/Entete";
import PiedDePage from "@/components/PiedDePage";
import { dateFr, fcfa } from "@/lib/dates";
import { etatPremium, formulesEnVente } from "@/lib/serveur/abonnement";
import { compteCourant } from "@/lib/serveur/auth";
import { paiementDisponible } from "@/lib/serveur/wave";

export const metadata: Metadata = { title: "Premium" };

export default async function Page() {
  const moi = await compteCourant();
  const [formules, etat] = await Promise.all([formulesEnVente(), moi ? etatPremium(moi.id) : null]);
  return (
    <>
      <Entete />
      <main>
        <div className="band field stack-y">
          <h1>Tout le cours avec Premium</h1>
          <ul>
            <li>Les 8 semaines du programme et tous les exercices</li>
            <li>Tous les accords, les gammes et les sept modes</li>
            <li>Toutes les partitions et le jeu des notes du manche</li>
            <li>L’historique de vos séances et vos records</li>
          </ul>
          {etat?.premium && etat.fin && (
            <p>
              <strong>Vous êtes abonné jusqu’au {dateFr(etat.fin)}.</strong> Un renouvellement s’ajoute à la suite, aucun jour n’est perdu.
            </p>
          )}
        </div>
        <div className="band stack-y">
          <div className="formules">
            {formules.map((f) => (
              <div className={`formule ${f.mois > 1 ? "field phare" : ""}`} key={f.id}>
                <h2>{f.nom}</h2>
                <div className="prix">{fcfa(f.prix)}</div>
                <p>{f.mois === 1 ? "pour un mois" : `pour ${f.mois} mois, soit ${fcfa(Math.round(f.prix / f.mois))} par mois`}</p>
                {paiementDisponible() && <BoutonPayer formuleId={f.id} texte={etat?.premium ? "Prolonger avec Wave" : "Payer avec Wave"} />}
              </div>
            ))}
          </div>
          {!paiementDisponible() && <p className="info">Le paiement en ligne ouvrira bientôt. En attendant, le cours gratuit est ouvert.</p>}
          <p>
            Aucun prélèvement automatique : à la fin de la période, votre compte repasse en gratuit et votre progression est gardée. Vous renouvelez si vous le
            souhaitez.
          </p>
        </div>
      </main>
      <PiedDePage />
    </>
  );
}
