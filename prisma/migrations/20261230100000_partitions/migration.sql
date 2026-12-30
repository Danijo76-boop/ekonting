-- Partitions déchiffrées ou écrites par un élève : privées, effacées avec son compte.
CREATE TABLE "PartitionPerso" (
    "id" TEXT NOT NULL,
    "utilisateurId" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "auteur" TEXT,
    "tonalite" TEXT NOT NULL,
    "mesure" TEXT NOT NULL,
    "tempo" INTEGER NOT NULL,
    "partition" TEXT NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PartitionPerso_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PartitionPerso_tempo_check" CHECK ("tempo" BETWEEN 30 AND 240)
);

CREATE INDEX "PartitionPerso_utilisateurId_modifieLe_idx" ON "PartitionPerso"("utilisateurId", "modifieLe");

ALTER TABLE "PartitionPerso" ADD CONSTRAINT "PartitionPerso_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;
