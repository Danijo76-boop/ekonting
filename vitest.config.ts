import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@/": fileURLToPath(new URL(".", import.meta.url)),
      // « server-only » refuse d'être chargé hors de Next.js : on le remplace par un module vide.
      "server-only": fileURLToPath(new URL("./tests/outils/vide.ts", import.meta.url)),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    // Les tests partagent la même base : un fichier après l'autre.
    fileParallelism: false,
    testTimeout: 20_000,
    setupFiles: ["tests/outils/preparation.ts"],
  },
});
