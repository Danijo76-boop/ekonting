import { NextResponse } from "next/server";
import { compteCourant, versSession } from "@/lib/serveur/auth";
import { avecJournal } from "@/lib/serveur/journal";

export const dynamic = "force-dynamic";

// GET /api/auth/moi : la personne connectée, ou null.
export const GET = avecJournal("GET /api/auth/moi", async () => {
  const compte = await compteCourant();
  return NextResponse.json({ utilisateur: compte ? versSession(compte) : null });
});
