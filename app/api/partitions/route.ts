import { NextResponse } from "next/server";
import { compteCourant } from "@/lib/serveur/auth";
import { db } from "@/lib/serveur/db";
import { avecJournal } from "@/lib/serveur/journal";
import { partitionsDe, verifier } from "@/lib/serveur/partitions";
import { reglages } from "@/lib/serveur/reglages";
import { ecriture, refus } from "@/lib/serveur/route";

export const dynamic = "force-dynamic";

// GET /api/partitions : les partitions de l'élève connecté, jamais celles d'un autre.
export const GET = avecJournal("GET /api/partitions", async () => {
  const moi = await compteCourant();
  if (!moi) return refus("Connexion requise.", 401);
  return NextResponse.json({ partitions: await partitionsDe(moi.id) }, { headers: { "Cache-Control": "private, no-store" } });
});

// POST /api/partitions  { id?, titre, auteur?, compositeur?, arrangeur?, signature?, signatureTracee?, tonalite, mesure, tempo, partition | voix: [{ nom, octave, partition }] } : crée, ou remplace si « id » est donné.
// Huit voix avec leurs paroles dépassent la taille ordinaire d'une demande.
export const POST = ecriture("POST /api/partitions", async (moi, c) => {
  const donnees = verifier(c);
  if (!donnees) return refus("Partition incomplète ou illisible.");
  if (c.id !== undefined) {
    if (typeof c.id !== "string") return refus("Demande incomplète.");
    const { count } = await db.partitionPerso.updateMany({ where: { id: c.id, utilisateurId: moi.id }, data: donnees });
    return count ? NextResponse.json({ id: c.id }) : refus("Partition introuvable.", 404);
  }
  const { partitionsMax } = await reglages();
  if ((await db.partitionPerso.count({ where: { utilisateurId: moi.id } })) >= partitionsMax)
    return refus(`Vous avez déjà ${partitionsMax} partition${partitionsMax > 1 ? "s" : ""}. Supprimez-en une pour en ajouter.`, 409);
  const { id } = await db.partitionPerso.create({ data: { ...donnees, utilisateurId: moi.id }, select: { id: true } });
  return NextResponse.json({ id }, { status: 201 });
}, 400_000);

// DELETE /api/partitions  { id }
export const DELETE = ecriture("DELETE /api/partitions", async (moi, c) => {
  if (typeof c.id !== "string") return refus("Demande incomplète.");
  const { count } = await db.partitionPerso.deleteMany({ where: { id: c.id, utilisateurId: moi.id } });
  return count ? NextResponse.json({ ok: true }) : refus("Partition introuvable.", 404);
});
