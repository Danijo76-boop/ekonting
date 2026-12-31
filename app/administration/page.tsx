import type { Metadata } from "next";
import CadreAdmin from "@/components/CadreAdmin";
import { fcfa } from "@/lib/dates";
import { exigerAdmin } from "@/lib/serveur/administration";
import { db } from "@/lib/serveur/db";
import { canauxConfigures, otpActif } from "@/lib/serveur/otp";
import { paiementDisponible } from "@/lib/serveur/wave";

export const metadata: Metadata = { title: "Administration" };

export default async function Page() {
  await exigerAdmin("/administration");
  const maintenant = new Date(),
    mois = new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth(), 1)),
    semaine = new Date(maintenant.getTime() - 7 * 86_400_000),
    vrais = { email: { not: { endsWith: "@compte.invalid" } } };
  const [comptes, nouveaux, premium, encaisse, partitions, alertes] = await Promise.all([
    db.utilisateur.count({ where: vrais }),
    db.utilisateur.count({ where: { ...vrais, inscritLe: { gte: semaine } } }),
    db.abonnement.groupBy({ by: ["utilisateurId"], where: { annuleLe: null, debut: { lte: maintenant }, fin: { gt: maintenant } } }),
    db.paiement.aggregate({ where: { statut: "paye", payeLe: { gte: mois } }, _sum: { montant: true } }),
    db.partitionPerso.count(),
    db.journalTechnique.count({ where: { niveau: "erreur", date: { gte: semaine } } }),
  ]);
  const chiffres = [
    [comptes, "comptes"],
    [nouveaux, "inscrits depuis 7 jours"],
    [premium.length, "abonnés Premium"],
    [fcfa(encaisse._sum.montant ?? 0), "encaissés ce mois-ci"],
    [partitions, "partitions enregistrées"],
    [alertes, "erreurs depuis 7 jours"],
  ];
  const { whatsapp, sms, email } = canauxConfigures();
  const services = [
    ["Paiement Wave", paiementDisponible(), "La clé Wave manque : personne ne peut payer."],
    ["Envoi des codes", whatsapp || sms || email, "Aucun moyen d’envoi : « Mot de passe oublié » ne marche pas."],
    ["Double vérification", otpActif(), "Inactive : la connexion demande seulement le mot de passe. Choisissez-en un long et unique pour votre compte."],
  ] as const;
  return (
    <CadreAdmin page="/administration" titre="Administration">
      <div className="band stack-y">
        <dl className="chiffres">
          {chiffres.map(([n, t]) => (
            <div key={t}>
              <dt>{t}</dt>
              <dd>{n}</dd>
            </div>
          ))}
        </dl>
        <h2>Services</h2>
        <table>
          <tbody>
            {services.map(([nom, ok, manque]) => (
              <tr key={nom}>
                <th scope="row">{nom}</th>
                <td>{ok ? "En service" : manque}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>Les partitions des élèves restent privées : leur nombre s’affiche ici, jamais leur contenu.</p>
      </div>
    </CadreAdmin>
  );
}
