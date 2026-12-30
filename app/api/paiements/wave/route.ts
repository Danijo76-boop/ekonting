import { NextResponse } from "next/server";
import { confirmerPaiement } from "@/lib/serveur/abonnement";
import { db } from "@/lib/serveur/db";
import { avecJournal, log } from "@/lib/serveur/journal";
import { lireTexte } from "@/lib/serveur/securite";
import { signatureWaveValide } from "@/lib/serveur/wave";

// POST /api/paiements/wave : notification de Wave quand un paiement change d'état (adresse à déclarer chez Wave).
// Rien n'est accordé sur la foi de la notification : elle déclenche une relecture du paiement chez Wave.
// Une notification non signée est refusée ; la page de retour relit de toute façon le paiement.
export const POST = avecJournal("POST /api/paiements/wave", async (requete: Request) => {
  const corps = await lireTexte(requete, 100_000);
  if (corps === null) return NextResponse.json({ ok: false }, { status: 413 });
  if (!signatureWaveValide(requete.headers.get("wave-signature"), corps)) {
    log.warn("Wave : notification refusée, signature invalide ou absente");
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  let evenement: { data?: { id?: unknown; client_reference?: unknown } } | null;
  try {
    evenement = JSON.parse(corps);
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const { id: session, client_reference: reference } = evenement?.data ?? {};
  const criteres = [...(typeof session === "string" ? [{ waveSessionId: session }] : []), ...(typeof reference === "string" ? [{ id: reference }] : [])];
  const paiement = criteres.length ? await db.paiement.findFirst({ where: { OR: criteres }, select: { id: true } }) : null;
  // En cas d'erreur ici, la réponse 500 fait renvoyer la notification par Wave plus tard.
  if (paiement) await confirmerPaiement(paiement.id);
  return NextResponse.json({ ok: true });
});
