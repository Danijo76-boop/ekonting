import { NextResponse } from "next/server";
import { jourAcceptable } from "@/lib/dates";
import { ajouterPratique } from "@/lib/serveur/cours";
import { ecriture, refus } from "@/lib/serveur/route";

// POST /api/pratique  { jour, secondes } : temps joué depuis le dernier envoi (toutes les 30 secondes environ).
export const POST = ecriture("POST /api/pratique", async (moi, c) => {
  const jour = jourAcceptable(c.jour);
  const s = c.secondes;
  if (!jour || typeof s !== "number" || !Number.isInteger(s) || s < 1 || s > 1200) return refus("Demande incomplète.");
  await ajouterPratique(moi.id, jour, s);
  return NextResponse.json({ ok: true });
});
