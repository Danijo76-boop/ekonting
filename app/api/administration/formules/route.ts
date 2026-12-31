import { NextResponse } from "next/server";
import { changerFormule } from "@/lib/serveur/administration";
import { administrer, refus } from "@/lib/serveur/route";

// PUT /api/administration/formules  { id, nom, prix, active }
export const PUT = administrer("PUT /api/administration/formules", async (_moi, { id, nom, prix, active }) => {
  if (typeof id !== "string") return refus("Demande incomplète.");
  const r = await changerFormule(id, { nom, prix, active });
  return r.ok ? NextResponse.json({ ok: true }) : refus(r.erreur, r.status);
});
