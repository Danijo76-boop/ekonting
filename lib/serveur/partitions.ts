import "server-only";
import { ecrire, lire, MESURES, TONALITES } from "@/public/js/musique.js";
import { db } from "./db";

export const MAX_PARTITIONS = 100;
const MAX_NOTES = 1500;

const texte = (v: unknown, max: number) => (typeof v === "string" && v.trim().length <= max ? v.trim().replace(/\s+/g, " ") : null);

// Vérifie ce qu'envoie le navigateur avec la même règle de lecture que l'écran. Rend null si quelque chose ne va pas.
export function verifier(c: Record<string, unknown>) {
  const titre = texte(c.titre, 100),
    auteur = c.auteur == null ? "" : texte(c.auteur, 100);
  if (!titre || auteur === null) return null;
  if (!TONALITES.includes(c.tonalite as string) || !MESURES.includes(c.mesure as string)) return null;
  if (typeof c.tempo !== "number" || !Number.isInteger(c.tempo) || c.tempo < 30 || c.tempo > 240) return null;
  if (typeof c.partition !== "string" || c.partition.length > 30_000) return null;
  try {
    const bars = lire(c.partition);
    const n = bars.flat().length;
    if (!n || n > MAX_NOTES) return null;
    return { titre, auteur: auteur || null, tonalite: c.tonalite as string, mesure: c.mesure as string, tempo: c.tempo, partition: ecrire(bars) };
  } catch {
    return null;
  }
}

export const partitionsDe = (utilisateurId: string) =>
  db.partitionPerso.findMany({
    where: { utilisateurId },
    orderBy: { modifieLe: "desc" },
    select: { id: true, titre: true, auteur: true, tonalite: true, mesure: true, tempo: true, partition: true },
  });
