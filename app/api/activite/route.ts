import { NextResponse } from "next/server";
import { ecriture } from "@/lib/serveur/route";

// POST /api/activite : l'élève est toujours là ; la session est prolongée au passage (compteCourant).
export const POST = ecriture("POST /api/activite", async () => NextResponse.json({ ok: true }));
