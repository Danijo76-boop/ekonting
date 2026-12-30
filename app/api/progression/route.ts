import { NextResponse } from "next/server";
import { noterProgression } from "@/lib/serveur/cours";
import { ecriture, refus } from "@/lib/serveur/route";

// PUT /api/progression  { contenuId, atteint }
export const PUT = ecriture("PUT /api/progression", async (moi, c) => {
  if (typeof c.contenuId !== "string" || typeof c.atteint !== "boolean") return refus("Demande incomplète.");
  return (await noterProgression(moi.id, c.contenuId, c.atteint)) ? NextResponse.json({ ok: true }) : refus("Contenu indisponible.", 403);
});
