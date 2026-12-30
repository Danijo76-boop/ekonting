import "server-only";
import { Prisma } from "@prisma/client";
import { ecrire, lire, MESURES, TONALITES } from "@/public/js/musique.js";
import { traceValide } from "@/public/js/signature.js";
import { db } from "./db";

export const MAX_PARTITIONS = 100;
const MAX_NOTES = 1500,
  MAX_VOIX = 8;

const texte = (v: unknown, max: number) => (typeof v === "string" && v.trim().length <= max ? v.trim().replace(/\s+/g, " ") : null);

// Relit des notes et les réécrit au propre. Rend null si une note est illisible.
function notes(v: unknown) {
  if (typeof v !== "string" || v.length > 30_000) return null;
  try {
    const bars = lire(v),
      n = bars.flat().length;
    return n && n <= MAX_NOTES ? ecrire(bars) : null;
  } catch {
    return null;
  }
}
function lireVoix(v: unknown) {
  if (!Array.isArray(v) || v.length < 2 || v.length > MAX_VOIX) return null;
  const out = [];
  for (const x of v as Record<string, unknown>[]) {
    const nom = texte(x?.nom, 40),
      partition = notes(x?.partition);
    if (!nom || !partition || !Number.isInteger(x.octave) || Math.abs(x.octave as number) > 4) return null;
    out.push({ nom, octave: x.octave as number, partition });
  }
  return out;
}

// Vérifie ce qu'envoie le navigateur avec la même règle de lecture que l'écran. Rend null si quelque chose ne va pas.
export function verifier(c: Record<string, unknown>) {
  const titre = texte(c.titre, 100),
    [auteur, compositeur, arrangeur, signature] = [c.auteur, c.compositeur, c.arrangeur, c.signature].map((x) => (x == null ? "" : texte(x, 100)));
  if (!titre || auteur === null || compositeur === null || arrangeur === null || signature === null) return null;
  const signatureTracee = (c.signatureTracee as string | null | undefined) || null;
  if (signatureTracee !== null && !traceValide(signatureTracee)) return null;
  if (!TONALITES.includes(c.tonalite as string) || !MESURES.includes(c.mesure as string)) return null;
  if (typeof c.tempo !== "number" || !Number.isInteger(c.tempo) || c.tempo < 30 || c.tempo > 240) return null;
  const voix = c.voix == null ? null : lireVoix(c.voix);
  if (c.voix != null && !voix) return null;
  const partition = voix ? voix[0].partition : notes(c.partition);
  if (!partition) return null;
  const credits = { auteur: auteur || null, compositeur: compositeur || null, arrangeur: arrangeur || null, signature: signature || null, signatureTracee };
  return { titre, ...credits, tonalite: c.tonalite as string, mesure: c.mesure as string, tempo: c.tempo, partition, voix: voix ?? Prisma.DbNull };
}

export const partitionsDe = (utilisateurId: string) =>
  db.partitionPerso.findMany({
    where: { utilisateurId },
    orderBy: { modifieLe: "desc" },
    select: { id: true, titre: true, auteur: true, compositeur: true, arrangeur: true, signature: true, signatureTracee: true, tonalite: true, mesure: true, tempo: true, partition: true, voix: true },
  });
