import { NextResponse } from "next/server";
import { activer } from "@/lib/serveur/administration";
import { ecriture, refus } from "@/lib/serveur/route";
import { freiner, LIMITES } from "@/lib/serveur/securite";

// POST /api/administration/activer  { code } : premier administrateur, une seule fois.
export const POST = ecriture("POST /api/administration/activer", async (moi, { code }) => {
  if (await freiner(`activation:${moi.id}`, LIMITES.suppression)) return refus("Trop d’essais. Réessayez dans une heure.", 429);
  const r = await activer(moi, code);
  return r.ok ? NextResponse.json({ ok: true }) : refus(r.erreur, r.status);
});
