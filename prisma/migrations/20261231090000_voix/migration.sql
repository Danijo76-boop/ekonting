-- Voix d'un chœur (soprano, alto, ténor, basse) : [{ "nom", "octave", "partition" }]. Vide pour une mélodie seule.
ALTER TABLE "PartitionPerso" ADD COLUMN "voix" JSONB;
