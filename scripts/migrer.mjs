// Avant la compilation, lors d'un déploiement : applique les migrations puis charge le contenu du cours.
// Les migrations exigent une connexion directe : on prend l'adresse « non mutualisée » de l'hébergeur si elle existe.
import { spawnSync } from "node:child_process";

const directe = process.env.DATABASE_URL_UNPOOLED || process.env.POSTGRES_URL_NON_POOLING || process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!directe) {
  console.error("Déploiement interrompu : aucune base de données n'est configurée (variable DATABASE_URL).");
  process.exit(1);
}
const env = { ...process.env, DATABASE_URL: directe };
for (const [cmd, ...args] of [
  ["npx", "prisma", "migrate", "deploy"],
  ["node", "prisma/seed.mjs"],
]) {
  const code = spawnSync(cmd, args, { stdio: "inherit", env }).status ?? 1;
  if (code) process.exit(code);
}
