import "server-only";
import type { Contenu, TypeContenu } from "@prisma/client";
import { versJour } from "@/lib/dates";
import { etatPremium } from "./abonnement";
import { db } from "./db";

/* ── Cours et progression ──
   Seule porte d'accès au contenu : un contenu Premium part sans ses données (« verrouille ») si l'élève n'est pas abonné. */

export const peutLire = (c: Pick<Contenu, "acces" | "publie">, premium: boolean) => c.publie && (c.acces === "gratuit" || premium);

export async function coursDe(utilisateurId: string) {
  const { premium, fin } = await etatPremium(utilisateurId);
  const depuis = new Date(Date.now() - (premium ? 8 : 1) * 86_400_000);
  const [contenus, progression, records, jours] = await Promise.all([
    db.contenu.findMany({ where: { publie: true }, orderBy: [{ type: "asc" }, { ordre: "asc" }] }),
    db.progression.findMany({ where: { utilisateurId }, select: { contenuId: true } }),
    premium ? db.scoreChangement.groupBy({ by: ["accordAId", "accordBId"], where: { utilisateurId }, _max: { score: true } }) : [],
    db.jourPratique.findMany({ where: { utilisateurId, jour: { gte: new Date(`${versJour(depuis)}T00:00:00Z`) } } }),
  ]);
  return {
    premium,
    fin,
    contenus: contenus.map((c) => {
      const ouvert = peutLire(c, premium);
      return { id: c.id, type: c.type, titre: c.titre, niveau: c.niveau, verrouille: !ouvert, donnees: ouvert ? c.donnees : null };
    }),
    progression: progression.map((p) => p.contenuId),
    records: records.map((r) => ({ a: r.accordAId, b: r.accordBId, score: r._max.score ?? 0 })),
    jours: jours.map((j) => ({ jour: versJour(j.jour), secondes: j.secondes })),
  };
}

// Vrai si tous ces contenus existent, sont du bon type et sont ouverts à l'élève.
async function accessibles(utilisateurId: string, ids: string[], types: TypeContenu[]) {
  const [{ premium }, contenus] = await Promise.all([etatPremium(utilisateurId), db.contenu.findMany({ where: { id: { in: ids }, type: { in: types } } })]);
  return contenus.length === new Set(ids).size && contenus.every((c) => peutLire(c, premium));
}

export async function noterProgression(utilisateurId: string, contenuId: string, atteint: boolean): Promise<boolean> {
  if (!(await accessibles(utilisateurId, [contenuId], ["semaine", "exercice", "morceau"]))) return false;
  if (atteint) await db.progression.createMany({ data: [{ utilisateurId, contenuId }], skipDuplicates: true });
  else await db.progression.deleteMany({ where: { utilisateurId, contenuId } });
  return true;
}

export async function noterScore(utilisateurId: string, a: string, b: string, score: number): Promise<boolean> {
  if (a === b || !Number.isInteger(score) || score < 0 || score > 200) return false;
  const [accordAId, accordBId] = [a, b].sort();
  if (!(await accessibles(utilisateurId, [accordAId, accordBId], ["accord"]))) return false;
  await db.scoreChangement.create({ data: { utilisateurId, accordAId, accordBId, score } });
  return true;
}

export async function ajouterPratique(utilisateurId: string, jour: Date, secondes: number) {
  await db.$executeRaw`
    INSERT INTO "JourPratique" ("utilisateurId", jour, secondes) VALUES (${utilisateurId}, ${versJour(jour)}::date, ${secondes})
    ON CONFLICT ("utilisateurId", jour) DO UPDATE SET secondes = LEAST(86400, "JourPratique".secondes + EXCLUDED.secondes)`;
}
