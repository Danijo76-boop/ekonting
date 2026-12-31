import { NextResponse } from "next/server";
import { log } from "@/lib/serveur/journal";
import { changerReglages } from "@/lib/serveur/reglages";
import { administrer, refus } from "@/lib/serveur/route";

// PUT /api/administration/reglages  { valeurs: { cle: valeur } }
export const PUT = administrer("PUT /api/administration/reglages", async (_moi, c) => {
  if (!c.valeurs || typeof c.valeurs !== "object" || Array.isArray(c.valeurs)) return refus("Demande incomplète.");
  const r = await changerReglages(c.valeurs as Record<string, unknown>);
  if (!r.ok) return refus(r.erreur);
  if (r.changes.length) log.audit("Administration : réglages changés", { reglages: r.changes });
  return NextResponse.json({ ok: true, changes: r.changes.length });
});
