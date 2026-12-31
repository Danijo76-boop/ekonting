import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "./db";

/* ── Décoration des partitions ──
   Seulement des images WebP, JPEG ou PNG déjà réduites par le navigateur, et des motifs connus : jamais de code ni d'adresse extérieure. */
export const TAILLE_DECOR = 1_000_000;
// Place totale des décorations d'un compte.
export const MAX_DECORS_COMPTE = 12_000_000;
export const MAX_OBJETS = 12,
  MAX_IMAGE = 150_000;
const IMAGE = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/;
const DEBUT = { webp: "UklGR", jpeg: "/9j/", png: "iVBORw0KGgo" } as const;
const parmi = <T extends string>(v: unknown, l: readonly T[]) => (l.includes(v as T) ? (v as T) : null);
const nombre = (v: unknown, a: number, b: number) => (typeof v === "number" && v >= a && v <= b ? v : null);

function objet(v: unknown) {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>,
    place = { z: parmi(o.z, ["haut", "page", "bas"]), x: nombre(o.x, 0, 1), y: nombre(o.y, 0, 1), l: nombre(o.l, 0.03, 1), r: nombre(o.r, -360, 360), o: nombre(o.o, 0.1, 1) };
  if (Object.values(place).includes(null)) return null;
  if (o.t === "image") {
    if (typeof o.src !== "string" || o.src.length > MAX_IMAGE) return null;
    const type = IMAGE.exec(o.src)?.[1] as keyof typeof DEBUT | undefined;
    return type && o.src.split(",")[1].startsWith(DEBUT[type]) ? { t: "image", src: o.src, ...place } : null;
  }
  const n = parmi(o.n, ["fleur", "feuille", "etoile", "coeur", "note", "croix", "colombe", "bande"]),
    c = parmi(o.c, ["#a8123e", "#f4ad27", "#0b6b4c", "#2f55a4", "#21120e"]);
  return o.t === "motif" && n && c ? { t: "motif", n, c, ...place } : null;
}

// Rend la décoration vérifiée, ou undefined si quelque chose ne va pas. null : aucune décoration.
export function verifierDecor(v: unknown) {
  if (v === null) return null;
  if (!v || typeof v !== "object") return undefined;
  const d = v as Record<string, unknown>,
    cadre = parmi(d.cadre, ["aucun", "trait", "double", "pagne"]),
    papier = parmi(d.papier, ["blanc", "creme", "ciel", "rose", "vert"]),
    place = parmi(d.place, ["non", "haut", "bas", "deux"]);
  if (!cadre || !papier || !place || !Array.isArray(d.objets) || d.objets.length > MAX_OBJETS) return undefined;
  const objets = d.objets.map(objet);
  return objets.includes(null) ? undefined : { cadre, papier, place, objets };
}

export async function lireDecor(id: string, utilisateurId: string) {
  return db.partitionPerso.findFirst({ where: { id, utilisateurId }, select: { decor: true } });
}

// Rend « absente » (pas à ce compte), « plein » ou « ok ».
export async function garderDecor(id: string, utilisateurId: string, decor: NonNullable<ReturnType<typeof verifierDecor>> | null) {
  if (decor) {
    const [{ total }] = await db.$queryRaw<{ total: bigint }[]>`
      SELECT COALESCE(SUM(octet_length("decor"::text)), 0)::bigint AS total FROM "PartitionPerso" WHERE "utilisateurId" = ${utilisateurId} AND "id" <> ${id}`;
    if (Number(total) + JSON.stringify(decor).length > MAX_DECORS_COMPTE) return "plein" as const;
  }
  const { count } = await db.partitionPerso.updateMany({ where: { id, utilisateurId }, data: { decor: (decor as Prisma.InputJsonValue | null) ?? Prisma.DbNull } });
  return count ? ("ok" as const) : ("absente" as const);
}
