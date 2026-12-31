import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BoutonDeconnexion, SupprimerCompte } from "@/components/Actions";
import DeconnexionInactivite from "@/components/DeconnexionInactivite";
import Entete from "@/components/Entete";
import PiedDePage from "@/components/PiedDePage";
import { versConnexion } from "@/lib/acces";
import { dateFr, fcfa } from "@/lib/dates";
import { etatPremium } from "@/lib/serveur/abonnement";
import { compteCourant } from "@/lib/serveur/auth";
import { db } from "@/lib/serveur/db";
import { reglages } from "@/lib/serveur/reglages";

export const metadata: Metadata = { title: "Compte" };

export default async function Page() {
  const moi = await compteCourant();
  if (!moi) redirect(versConnexion("/compte"));
  const [{ inactiviteMinutes }, etat, paiements] = await Promise.all([
    reglages(),
    etatPremium(moi.id),
    db.paiement.findMany({ where: { utilisateurId: moi.id, statut: "paye" }, orderBy: { payeLe: "desc" }, include: { formule: true } }),
  ]);
  return (
    <>
      <Entete />
      <DeconnexionInactivite minutes={inactiviteMinutes} />
      <main>
        <div className="band field stack-y">
          <h1>{moi.nom}</h1>
          <p>{moi.email}</p>
          <p>
            <strong>{etat.premium && etat.fin ? `Premium jusqu’au ${dateFr(etat.fin)}` : "Compte gratuit"}</strong>
          </p>
          <div className="row">
            <a className="btn go" href="/abonnement">
              {etat.premium ? "Prolonger Premium" : "Voir les formules"}
            </a>
            {moi.role === "admin" && (
              <a className="btn" href="/administration">
                Administration
              </a>
            )}
            <BoutonDeconnexion />
          </div>
        </div>
        {paiements.length > 0 && (
          <div className="band stack-y">
            <h2>Paiements</h2>
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Formule</th>
                  <th>Montant</th>
                </tr>
              </thead>
              <tbody>
                {paiements.map((p) => (
                  <tr key={p.id}>
                    <td>{p.payeLe && dateFr(p.payeLe)}</td>
                    <td>{p.formule.nom}</td>
                    <td>{fcfa(p.montant)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="band stack-y">
          <h2>Sécurité</h2>
          <p>Changer de mot de passe déconnecte tous vos autres appareils.</p>
          <div>
            <a className="btn" href="/mot-de-passe-oublie">
              Changer de mot de passe
            </a>
          </div>
          <SupprimerCompte />
        </div>
      </main>
      <PiedDePage />
    </>
  );
}
