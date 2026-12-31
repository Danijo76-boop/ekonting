import { NextResponse } from "next/server";
import { changerAcces } from "@/lib/serveur/administration";
import { administrer, refus } from "@/lib/serveur/route";

// PUT /api/administration/contenus  { id, acces }
export const PUT = administrer("PUT /api/administration/contenus", async (_moi, { id, acces }) => {
  if (typeof id !== "string" || (acces !== "gratuit" && acces !== "premium")) return refus("Demande incomplète.");
  const r = await changerAcces(id, acces);
  return r.ok ? NextResponse.json({ ok: true }) : refus(r.erreur, r.status);
});
