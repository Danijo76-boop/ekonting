import { NextResponse } from "next/server";
import { fermerSession, verifierMotDePasse } from "@/lib/serveur/auth";
import { supprimerCompte } from "@/lib/serveur/compte";
import { ecriture, refus } from "@/lib/serveur/route";
import { freiner, LIMITES } from "@/lib/serveur/securite";

// POST /api/compte/supprimer  { motDePasse } : le mot de passe est redemandé, une session ouverte ne suffit pas.
export const POST = ecriture("POST /api/compte/supprimer", async (moi, c) => {
  if (await freiner(`suppression:${moi.id}`, LIMITES.suppression)) return refus("Trop d'essais. Réessayez dans une heure.", 429);
  if (typeof c.motDePasse !== "string" || !(await verifierMotDePasse(c.motDePasse, moi.motDePasseHash))) return refus("Mot de passe incorrect.", 401);
  if (moi.role === "admin") return refus("Un administrateur ne peut pas supprimer son compte. Un autre administrateur doit d’abord vous retirer ce rôle.");
  await supprimerCompte(moi);
  await fermerSession();
  return NextResponse.json({ ok: true });
});
