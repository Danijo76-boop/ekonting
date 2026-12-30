import { NextResponse } from "next/server";
import { compteCourant } from "@/lib/serveur/auth";
import { garderDecor, lireDecor, TAILLE_DECOR, verifierDecor } from "@/lib/serveur/decor";
import { avecJournal } from "@/lib/serveur/journal";
import { ecriture, refus } from "@/lib/serveur/route";

export const dynamic = "force-dynamic";

// GET /api/partitions/decor?id=… : la décoration d'une partition du compte. À part de la liste, car les images pèsent.
export const GET = avecJournal("GET /api/partitions/decor", async (requete: Request) => {
  const moi = await compteCourant();
  if (!moi) return refus("Connexion requise.", 401);
  const p = await lireDecor(new URL(requete.url).searchParams.get("id") ?? "", moi.id);
  return p ? NextResponse.json({ decor: p.decor }, { headers: { "Cache-Control": "private, no-store" } }) : refus("Partition introuvable.", 404);
});

// PUT /api/partitions/decor  { id, decor }
export const PUT = ecriture(
  "PUT /api/partitions/decor",
  async (moi, c) => {
    const decor = verifierDecor(c.decor);
    if (typeof c.id !== "string" || decor === undefined) return refus("Décoration refusée : image illisible ou trop lourde.");
    const r = await garderDecor(c.id, moi.id, decor);
    if (r === "plein") return refus("Vos partitions portent déjà beaucoup d’images. Supprimez-en pour en ajouter.", 409);
    return r === "ok" ? NextResponse.json({ ok: true }) : refus("Partition introuvable.", 404);
  },
  TAILLE_DECOR,
);
