import { randomBytes } from "node:crypto";
import { hacherMotDePasse, ouvrirSession } from "@/lib/serveur/auth";
import { db } from "@/lib/serveur/db";
import { Navigateur } from "./navigateur";

/* Base des tests : jamais celle de production. Chaque test crée ses comptes en …@tests.invalid et les supprime ensuite. */
export const baseDisponible = !!process.env.DATABASE_URL;
const DOMAINE = "@tests.invalid";
export const MOT_DE_PASSE = "Teranga-6-cordes";
export const adresse = () => `test-${randomBytes(6).toString("hex")}${DOMAINE}`;

export const creerCompte = async (whatsapp: string | null = null) =>
  db.utilisateur.create({ data: { email: adresse(), nom: "Élève de test", whatsapp, motDePasseHash: await hacherMotDePasse(MOT_DE_PASSE) } });

export async function eleveConnecte() {
  const compte = await creerCompte();
  const nav = new Navigateur();
  await nav.appeler(async () => {
    await ouvrirSession(compte.id);
    return Response.json({});
  });
  return { compte, nav };
}

export async function nettoyer() {
  const ou = { utilisateur: { OR: [{ email: { endsWith: DOMAINE } }, { email: { endsWith: "@compte.invalid" } }] } };
  await db.abonnement.deleteMany({ where: ou });
  await db.paiement.deleteMany({ where: ou });
  await db.utilisateur.deleteMany({ where: ou.utilisateur });
  await db.tentative.deleteMany({ where: { OR: [{ cle: { contains: DOMAINE } }, { cle: { contains: "test-ip-" } }] } });
}
