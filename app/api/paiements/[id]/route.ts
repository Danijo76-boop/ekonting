import { NextResponse } from "next/server";
import { confirmerPaiement } from "@/lib/serveur/abonnement";
import { compteCourant } from "@/lib/serveur/auth";
import { db } from "@/lib/serveur/db";
import { avecJournal, log } from "@/lib/serveur/journal";
import { refus } from "@/lib/serveur/route";

// GET /api/paiements/<id> : état d'un paiement de l'élève connecté, relu chez Wave au passage.
export const GET = avecJournal("GET /api/paiements/[id]", async (_requete: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const moi = await compteCourant();
  if (!moi) return refus("Connexion requise.", 401);
  const avant = await db.paiement.findUnique({ where: { id } });
  if (!avant || avant.utilisateurId !== moi.id) return refus("Paiement introuvable.", 404);
  const p = await confirmerPaiement(id).catch((e) => {
    log.warn("Paiement : vérification chez Wave impossible", e);
    return avant;
  });
  return NextResponse.json({ statut: p?.statut, montant: p?.montant, mois: p?.mois });
});
