// Charge ou met à jour le contenu du cours. Sans danger à chaque déploiement : la progression des élèves n'est pas touchée.
import { PrismaClient } from "@prisma/client";
import { CONTENUS } from "./contenu.mjs";

const db = new PrismaClient();
try {
  await db.$transaction([
    // Les numéros d'ordre sont uniques par type : on les libère avant de les réattribuer.
    db.contenu.updateMany({ data: { ordre: { increment: 100_000 } } }),
    // « acces » n'est donné qu'à la création : ensuite, il se change dans Administration → Contenu.
    ...CONTENUS.map(({ id, acces, ...c }) => db.contenu.upsert({ where: { id }, create: { id, acces, ...c, publie: true }, update: { ...c, publie: true } })),
    // Un contenu retiré du cours est masqué, jamais supprimé.
    db.contenu.updateMany({ where: { id: { notIn: CONTENUS.map((c) => c.id) } }, data: { publie: false } }),
  ]);
  console.log(`Contenu du cours à jour : ${CONTENUS.length} éléments.`);
} finally {
  await db.$disconnect();
}
