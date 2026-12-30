import { NextResponse } from "next/server";
import { creerPaiement } from "@/lib/serveur/abonnement";
import { ecriture, refus } from "@/lib/serveur/route";
import { freiner, LIMITES } from "@/lib/serveur/securite";

// POST /api/paiements  { formuleId } : ouvre un paiement Wave. Le montant vient de la base, jamais du navigateur.
export const POST = ecriture("POST /api/paiements", async (moi, c, requete) => {
  if (await freiner(`paiement:${moi.id}`, LIMITES.paiement)) return refus("Trop de paiements ouverts aujourd'hui. Réessayez demain.", 429);
  const origine = (process.env.APP_URL || new URL(requete.url).origin).replace(/\/$/, "");
  const r = await creerPaiement(moi, c.formuleId, origine);
  return r.ok ? NextResponse.json(r.valeur, { status: 201 }) : refus(r.erreur, r.status);
});
