-- Réglages du site modifiables par un administrateur. Une ligne absente garde la valeur d'origine (lib/serveur/reglages.ts).
CREATE TABLE "Reglage" (
    "cle" TEXT NOT NULL,
    "valeur" JSONB NOT NULL,
    "modifieLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Reglage_pkey" PRIMARY KEY ("cle")
);
