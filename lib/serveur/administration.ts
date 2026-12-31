import "server-only";
import { createHash, timingSafeEqual } from "crypto";
import { notFound, redirect } from "next/navigation";
import type { Prisma, Utilisateur } from "@prisma/client";
import { versConnexion } from "@/lib/acces";
import { ajouterMois } from "@/lib/dates";
import { compteCourant, DUREE_SESSION_JOURS } from "./auth";
import { db } from "./db";
import { MAX_IMAGE, MAX_OBJETS } from "./decor";
import { log } from "./journal";
import { DUREE_CODE_MS, ESSAIS_MAX } from "./otp";
import { MAX_NOTES, MAX_VOIX } from "./partitions";
import { LIMITES, LONGUEUR_MIN_MOT_DE_PASSE } from "./securite";

/* ── Administration ──
   Chaque page et chaque route vérifie le rôle elle-même. Un administrateur ne voit jamais les partitions des élèves. */

export async function exigerAdmin(chemin: string): Promise<Utilisateur> {
  const moi = await compteCourant();
  if (!moi) redirect(versConnexion(chemin));
  // La page n'existe pas pour les autres.
  if (moi.role !== "admin") notFound();
  return moi;
}

type Resultat = { ok: true } | { ok: false; erreur: string; status?: number };
const non = (erreur: string, status = 400): Resultat => ({ ok: false, erreur, status });

/* ── Premier administrateur ──
   Un code à usage unique donne le rôle, tant qu'aucun administrateur n'existe. Seule son empreinte est ici : le code ne se devine pas. */
const EMPREINTE_CODE = "59fd1adb35dedaaefce6a90905887aac9cb3c23d326ddd0cf5bf93838ce2dd67";
const VERROU = 7_204_113;
export const activationPossible = async () => !(await db.reglage.findUnique({ where: { cle: "_activation" } })) && !(await db.utilisateur.count({ where: { role: "admin" } }));

export async function activer(moi: Utilisateur, code: unknown): Promise<Resultat> {
  const recu = createHash("sha256")
    .update(typeof code === "string" ? code.toUpperCase().replace(/[^A-Z0-9]/g, "") : "")
    .digest();
  if (!timingSafeEqual(recu, Buffer.from(process.env.CODE_ADMIN_EMPREINTE || EMPREINTE_CODE, "hex"))) {
    log.warn("Administration : code d'activation refusé", { utilisateurId: moi.id });
    return non("Ce code n’est pas le bon.", 403);
  }
  const fait = await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${VERROU})`;
    if ((await tx.reglage.findUnique({ where: { cle: "_activation" } })) || (await tx.utilisateur.count({ where: { role: "admin" } }))) return false;
    await tx.reglage.create({ data: { cle: "_activation", valeur: moi.id } });
    await tx.utilisateur.update({ where: { id: moi.id }, data: { role: "admin" } });
    return true;
  });
  if (!fait) return non("Le site a déjà un administrateur : c’est lui qui donne ce rôle.", 409);
  log.audit("Administration : premier administrateur activé", { utilisateurId: moi.id });
  return { ok: true };
}

/* ── Comptes ── */
export const ACTIONS_COMPTE = ["nommer", "retirer", "suspendre", "reactiver", "offrir", "reprendre"] as const;
export type ActionCompte = (typeof ACTIONS_COMPTE)[number];

export async function agirSurCompte(moi: Utilisateur, id: string, action: ActionCompte, mois: number): Promise<Resultat> {
  if (id === moi.id && action !== "offrir" && action !== "reprendre") return non("Vous ne pouvez pas changer votre propre rôle ni suspendre votre compte.");
  const r = await db.$transaction(async (tx): Promise<Resultat> => {
    // Un administrateur à la fois : deux personnes ne peuvent pas se retirer le rôle l'une à l'autre au même instant.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${VERROU})`;
    await tx.$queryRaw`SELECT id FROM "Utilisateur" WHERE id IN (${id}, ${moi.id}) ORDER BY id FOR UPDATE`;
    const auteur = await tx.utilisateur.findUnique({ where: { id: moi.id } });
    if (auteur?.role !== "admin" || auteur.suspendu) return non("Vous n’êtes plus administrateur.", 403);
    const compte = await tx.utilisateur.findUnique({ where: { id } });
    if (!compte || compte.email.endsWith("@compte.invalid")) return non("Compte introuvable.", 404);
    const changer = (data: Prisma.UtilisateurUpdateInput) => tx.utilisateur.update({ where: { id }, data });
    const maintenant = new Date();
    if (action === "nommer") {
      if (compte.suspendu) return non("Réactivez d’abord ce compte.");
      await changer({ role: "admin" });
    } else if (action === "retirer") await changer({ role: "eleve" });
    else if (action === "suspendre") {
      if (compte.role === "admin") return non("Retirez d’abord le rôle d’administrateur à ce compte.");
      await changer({ suspendu: true });
      await tx.session.deleteMany({ where: { utilisateurId: id } });
    } else if (action === "reactiver") await changer({ suspendu: false });
    else if (action === "offrir") {
      if (!Number.isInteger(mois) || mois < 1 || mois > 12) return non("Offrez entre 1 et 12 mois.");
      const derniere = await tx.abonnement.findFirst({ where: { utilisateurId: id, annuleLe: null, fin: { gt: maintenant } }, orderBy: { fin: "desc" } });
      const debut = derniere?.fin ?? maintenant;
      await tx.abonnement.create({ data: { utilisateurId: id, debut, fin: ajouterMois(debut, mois) } });
    } else {
      // Seuls les accès offerts se reprennent : un accès payé reste acquis.
      const { count } = await tx.abonnement.updateMany({ where: { utilisateurId: id, paiementId: null, annuleLe: null, fin: { gt: maintenant } }, data: { annuleLe: maintenant } });
      if (!count) return non("Ce compte n’a pas d’accès offert en cours.");
    }
    return { ok: true };
  });
  if (r.ok) log.audit(`Administration : ${action} un compte`, { par: moi.id, compte: id, ...(action === "offrir" && { mois }) });
  return r;
}

/* ── Contenu gratuit ou Premium ── */
// Les premiers pas du cours restent gratuits : les écrans s'appuient dessus.
export const TOUJOURS_GRATUIT = [
  "accord-am",
  "accord-em",
  "exercice-1",
  "exercice-2",
  "exercice-3",
  "exercice-4",
  "morceau-araignee",
  "morceau-joie",
  "morceau-lune",
  "semaine-1",
  "semaine-2",
];

export async function changerAcces(id: string, acces: "gratuit" | "premium"): Promise<Resultat> {
  if (acces === "premium" && TOUJOURS_GRATUIT.includes(id)) return non("Ce contenu reste gratuit : c’est le début du cours.");
  // L'écran des gammes s'ouvre ou se ferme en entier.
  const { count } = await db.contenu.updateMany({ where: { id, publie: true, type: { not: "gamme" } }, data: { acces } });
  if (!count) return non("Contenu introuvable.", 404);
  log.audit("Administration : accès d'un contenu changé", { contenu: id, acces });
  return { ok: true };
}

/* ── Formules ── */
export async function changerFormule(id: string, v: { nom: unknown; prix: unknown; active: unknown }): Promise<Resultat> {
  const nom = typeof v.nom === "string" ? v.nom.trim().replace(/\s+/g, " ") : "";
  if (!nom || nom.length > 60) return non("Donnez un nom à la formule, en 60 caractères au plus.");
  if (typeof v.prix !== "number" || !Number.isInteger(v.prix) || v.prix < 100 || v.prix > 1_000_000) return non("Le prix doit être un nombre entier, entre 100 et 1 000 000 FCFA.");
  if (typeof v.active !== "boolean") return non("Demande incomplète.");
  // Chaque paiement garde le montant du jour de l'achat : changer le prix ne touche pas l'historique.
  const { count } = await db.formule.updateMany({ where: { id }, data: { nom, prix: v.prix, active: v.active } });
  if (!count) return non("Formule introuvable.", 404);
  log.audit("Administration : formule changée", { formule: id, nom, prix: v.prix, active: v.active });
  return { ok: true };
}

/* ── Constantes ── montrées dans les paramètres, changées seulement dans le code. */
const minutes = (ms: number) => `${Math.round(ms / 60_000)} minutes`;
export const CONSTANTES: { nom: string; valeur: string; raison: string }[] = [
  { nom: "Nom du site", valeur: "Ekonting", raison: "Il est dans le logo, l’adresse et les codes envoyés." },
  { nom: "Monnaie", valeur: "FCFA", raison: "Wave n’encaisse que dans cette monnaie." },
  { nom: "Heure affichée", valeur: "Dakar", raison: "Les dates des abonnements en dépendent." },
  { nom: "Mot de passe", valeur: `${LONGUEUR_MIN_MOT_DE_PASSE} caractères au moins, une lettre et un chiffre`, raison: "Sécurité des comptes." },
  { nom: "Mots de passe erronés", valeur: `${LIMITES.connexionCompte.max} essais, puis ${minutes(LIMITES.connexionCompte.fenetreMs)} de blocage`, raison: "Sécurité des comptes." },
  { nom: "Code de vérification", valeur: `valable ${minutes(DUREE_CODE_MS)}, ${ESSAIS_MAX} essais`, raison: "Sécurité des comptes." },
  { nom: "Durée d’une connexion", valeur: `${DUREE_SESSION_JOURS} jours au plus`, raison: "Sécurité des comptes." },
  { nom: "Taille d’une partition", valeur: `${MAX_NOTES} notes par voix, ${MAX_VOIX} voix`, raison: "Au-delà, l’affichage devient trop lent." },
  { nom: "Décoration d’une partition", valeur: `${MAX_OBJETS} images et motifs, ${Math.round(MAX_IMAGE / 1000)} Ko par image`, raison: "Place dans la base." },
  { nom: "Instruments", valeur: "8", raison: "Chacun a ses sons et ses doigtés dans le code." },
];
