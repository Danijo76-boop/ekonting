-- Qui a fait la partition : compositeur, arrangeur, et signature de la personne qui l'a écrite ou déchiffrée.
ALTER TABLE "PartitionPerso" ADD COLUMN "compositeur" TEXT,
ADD COLUMN "arrangeur" TEXT,
ADD COLUMN "signature" TEXT;
