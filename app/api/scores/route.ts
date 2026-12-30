import { NextResponse } from "next/server";
import { noterScore } from "@/lib/serveur/cours";
import { ecriture, refus } from "@/lib/serveur/route";

// POST /api/scores  { a, b, score } : changements d'accord réussis en une minute.
export const POST = ecriture("POST /api/scores", async (moi, c) => {
  if (typeof c.a !== "string" || typeof c.b !== "string" || typeof c.score !== "number") return refus("Demande incomplète.");
  return (await noterScore(moi.id, c.a, c.b, c.score)) ? NextResponse.json({ ok: true }, { status: 201 }) : refus("Score refusé.", 403);
});
