import { NextResponse } from "next/server";
import { compteCourant } from "@/lib/serveur/auth";
import { coursDe } from "@/lib/serveur/cours";
import { avecJournal } from "@/lib/serveur/journal";
import { refus } from "@/lib/serveur/route";

// GET /api/cours : contenu ouvert à l'élève connecté, et sa progression.
export const GET = avecJournal("GET /api/cours", async () => {
  const moi = await compteCourant();
  return moi ? NextResponse.json(await coursDe(moi.id)) : refus("Connexion requise.", 401);
});
