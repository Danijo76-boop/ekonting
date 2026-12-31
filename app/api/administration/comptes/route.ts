import { NextResponse } from "next/server";
import { ACTIONS_COMPTE, agirSurCompte, type ActionCompte } from "@/lib/serveur/administration";
import { administrer, refus } from "@/lib/serveur/route";

// PUT /api/administration/comptes  { id, action, mois? }
export const PUT = administrer("PUT /api/administration/comptes", async (moi, { id, action, mois }) => {
  if (typeof id !== "string" || !ACTIONS_COMPTE.includes(action as ActionCompte)) return refus("Demande incomplète.");
  const r = await agirSurCompte(moi, id, action as ActionCompte, Number(mois));
  return r.ok ? NextResponse.json({ ok: true }) : refus(r.erreur, r.status);
});
