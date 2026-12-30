import "server-only";
import type { Paiement, Utilisateur } from "@prisma/client";
import { ajouterMois } from "@/lib/dates";
import { db } from "./db";
import { log } from "./journal";
import { creerSessionWave, lireSessionWave, paiementDisponible, paiementSimule } from "./wave";

/* ── Abonnement Premium ──
   1. creerPaiement : lit le prix dans la base (jamais dans la requête) et ouvre le paiement Wave.
   2. confirmerPaiement : relit l'état chez Wave ; s'il est payé, ouvre la période d'accès, une seule fois. */

type Resultat<T> = { ok: true; valeur: T } | { ok: false; erreur: string; status: number };
const refus = (erreur: string, status = 400): { ok: false; erreur: string; status: number } => ({ ok: false, erreur, status });

export type EtatPremium = { premium: boolean; fin: Date | null };

// Premium = une période non annulée est en cours. « fin » tient compte des renouvellements déjà payés.
export async function etatPremium(utilisateurId: string): Promise<EtatPremium> {
  const maintenant = new Date();
  const periodes = await db.abonnement.findMany({
    where: { utilisateurId, annuleLe: null, fin: { gt: maintenant } },
    orderBy: { fin: "desc" },
    select: { debut: true, fin: true },
  });
  return { premium: periodes.some((p) => p.debut <= maintenant), fin: periodes[0]?.fin ?? null };
}

export const formulesEnVente = () => db.formule.findMany({ where: { active: true }, orderBy: { mois: "asc" } });

export async function creerPaiement(compte: Utilisateur, formuleId: unknown, origine: string): Promise<Resultat<{ id: string; lien: string }>> {
  if (!paiementDisponible()) return refus("Le paiement en ligne n'est pas encore disponible.", 503);
  const formule = typeof formuleId === "string" ? await db.formule.findUnique({ where: { id: formuleId } }) : null;
  if (!formule?.active) return refus("Cette formule n'est pas en vente.");

  const paiement = await db.paiement.create({ data: { utilisateurId: compte.id, formuleId: formule.id, montant: formule.prix, mois: formule.mois } });
  try {
    const session = await creerSessionWave({
      montant: paiement.montant,
      reference: paiement.id,
      retourOk: `${origine}/paiement/retour?id=${paiement.id}`,
      retourErreur: `${origine}/paiement/retour?id=${paiement.id}`,
    });
    await db.paiement.update({ where: { id: paiement.id }, data: { waveSessionId: session.id, waveLien: session.lien } });
    log.info("Paiement ouvert", { paiementId: paiement.id, formule: formule.id, montant: paiement.montant, simule: paiementSimule() });
    return { ok: true, valeur: { id: paiement.id, lien: session.lien } };
  } catch (e) {
    await db.paiement.update({ where: { id: paiement.id }, data: { statut: "echoue" } });
    log.warn("Paiement : ouverture impossible", e);
    return refus("Le paiement n'a pas pu être ouvert. Réessayez dans un instant.", 502);
  }
}

// Le changement d'état conditionnel (en_attente → paye) garantit qu'un paiement ne s'applique qu'une fois ; le verrou sur
// le compte évite que deux paiements confirmés au même instant ouvrent des périodes qui se chevauchent.
async function appliquer(paiement: Paiement) {
  const applique = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Utilisateur" WHERE id = ${paiement.utilisateurId} FOR UPDATE`;
    const maintenant = new Date();
    const marque = await tx.paiement.updateMany({ where: { id: paiement.id, statut: { not: "paye" } }, data: { statut: "paye", payeLe: maintenant } });
    if (marque.count === 0) return false;
    const derniere = await tx.abonnement.findFirst({
      where: { utilisateurId: paiement.utilisateurId, annuleLe: null, fin: { gt: maintenant } },
      orderBy: { fin: "desc" },
    });
    const debut = derniere?.fin ?? maintenant;
    await tx.abonnement.create({
      data: { utilisateurId: paiement.utilisateurId, paiementId: paiement.id, debut, fin: ajouterMois(debut, paiement.mois) },
    });
    return true;
  });
  if (applique) log.audit("Paiement confirmé, accès Premium ouvert", { paiementId: paiement.id, montant: paiement.montant, mois: paiement.mois });
}

// Relit le paiement chez Wave et l'applique s'il est réglé. Sans danger si appelé plusieurs fois.
export async function confirmerPaiement(id: string): Promise<Paiement | null> {
  const paiement = await db.paiement.findUnique({ where: { id } });
  if (!paiement || paiement.statut === "paye" || !paiement.waveSessionId || paiementSimule()) return paiement;
  const etat = await lireSessionWave(paiement.waveSessionId);
  if (etat.reference && etat.reference !== paiement.id) {
    log.erreur("Paiement : référence Wave incohérente", { paiementId: paiement.id });
    return paiement;
  }
  if (etat.paye) {
    if (etat.montant !== null && Number(etat.montant) !== paiement.montant) {
      log.erreur("Paiement : montant réglé différent du prix", { paiementId: paiement.id, attendu: paiement.montant, recu: etat.montant });
      return paiement;
    }
    await appliquer(paiement);
  } else if (etat.termine) await db.paiement.updateMany({ where: { id, statut: "en_attente" }, data: { statut: "expire" } });
  return db.paiement.findUnique({ where: { id } });
}

// Paiement simulé (développement, sans clé Wave) : la page de simulation confirme comme le ferait Wave.
export async function confirmerPaiementSimule(id: string, utilisateurId: string): Promise<boolean> {
  if (!paiementSimule()) return false;
  const paiement = await db.paiement.findUnique({ where: { id } });
  if (!paiement || paiement.utilisateurId !== utilisateurId || paiement.statut !== "en_attente") return false;
  await appliquer(paiement);
  return true;
}
