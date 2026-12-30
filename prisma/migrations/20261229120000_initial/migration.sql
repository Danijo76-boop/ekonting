-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('eleve', 'admin');

-- CreateEnum
CREATE TYPE "ButOTP" AS ENUM ('connexion', 'reinitialisation');

-- CreateEnum
CREATE TYPE "CanalOTP" AS ENUM ('whatsapp', 'sms', 'email');

-- CreateEnum
CREATE TYPE "StatutPaiement" AS ENUM ('en_attente', 'paye', 'echoue', 'expire');

-- CreateEnum
CREATE TYPE "TypeContenu" AS ENUM ('semaine', 'exercice', 'accord', 'gamme', 'morceau');

-- CreateEnum
CREATE TYPE "Acces" AS ENUM ('gratuit', 'premium');

-- CreateTable
CREATE TABLE "Utilisateur" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "motDePasseHash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'eleve',
    "whatsapp" TEXT,
    "suspendu" BOOLEAN NOT NULL DEFAULT false,
    "inscritLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "derniereConnexion" TIMESTAMP(3),

    CONSTRAINT "Utilisateur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "jetonHash" TEXT NOT NULL,
    "utilisateurId" TEXT NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expireLe" TIMESTAMP(3) NOT NULL,
    "derniereActivite" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DefiOTP" (
    "id" TEXT NOT NULL,
    "jetonHash" TEXT NOT NULL,
    "utilisateurId" TEXT NOT NULL,
    "but" "ButOTP" NOT NULL DEFAULT 'connexion',
    "numero" TEXT,
    "canal" "CanalOTP",
    "codeHash" TEXT,
    "envoyeLe" TIMESTAMP(3),
    "envois" INTEGER NOT NULL DEFAULT 0,
    "essais" INTEGER NOT NULL DEFAULT 0,
    "expireLe" TIMESTAMP(3) NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DefiOTP_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tentative" (
    "cle" TEXT NOT NULL,
    "nb" INTEGER NOT NULL DEFAULT 1,
    "debut" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Tentative_pkey" PRIMARY KEY ("cle")
);

-- CreateTable
CREATE TABLE "JournalTechnique" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "niveau" TEXT NOT NULL,
    "categorie" TEXT,
    "message" TEXT NOT NULL,
    "details" JSONB,
    "requeteId" TEXT,
    "route" TEXT,
    "utilisateurId" TEXT,

    CONSTRAINT "JournalTechnique_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Formule" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prix" INTEGER NOT NULL,
    "mois" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Formule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Paiement" (
    "id" TEXT NOT NULL,
    "utilisateurId" TEXT NOT NULL,
    "formuleId" TEXT NOT NULL,
    "montant" INTEGER NOT NULL,
    "mois" INTEGER NOT NULL,
    "statut" "StatutPaiement" NOT NULL DEFAULT 'en_attente',
    "waveSessionId" TEXT,
    "waveLien" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "payeLe" TIMESTAMP(3),

    CONSTRAINT "Paiement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Abonnement" (
    "id" TEXT NOT NULL,
    "utilisateurId" TEXT NOT NULL,
    "paiementId" TEXT,
    "debut" TIMESTAMP(3) NOT NULL,
    "fin" TIMESTAMP(3) NOT NULL,
    "annuleLe" TIMESTAMP(3),
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Abonnement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Contenu" (
    "id" TEXT NOT NULL,
    "type" "TypeContenu" NOT NULL,
    "titre" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL,
    "niveau" TEXT,
    "acces" "Acces" NOT NULL DEFAULT 'premium',
    "publie" BOOLEAN NOT NULL DEFAULT false,
    "donnees" JSONB NOT NULL,
    "modifieLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Contenu_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Progression" (
    "utilisateurId" TEXT NOT NULL,
    "contenuId" TEXT NOT NULL,
    "atteintLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Progression_pkey" PRIMARY KEY ("utilisateurId","contenuId")
);

-- CreateTable
CREATE TABLE "ScoreChangement" (
    "id" TEXT NOT NULL,
    "utilisateurId" TEXT NOT NULL,
    "accordAId" TEXT NOT NULL,
    "accordBId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "joueLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScoreChangement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JourPratique" (
    "utilisateurId" TEXT NOT NULL,
    "jour" DATE NOT NULL,
    "secondes" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "JourPratique_pkey" PRIMARY KEY ("utilisateurId","jour")
);

-- CreateIndex
CREATE UNIQUE INDEX "Utilisateur_email_key" ON "Utilisateur"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Session_jetonHash_key" ON "Session"("jetonHash");

-- CreateIndex
CREATE INDEX "Session_utilisateurId_idx" ON "Session"("utilisateurId");

-- CreateIndex
CREATE INDEX "Session_expireLe_idx" ON "Session"("expireLe");

-- CreateIndex
CREATE UNIQUE INDEX "DefiOTP_jetonHash_key" ON "DefiOTP"("jetonHash");

-- CreateIndex
CREATE INDEX "DefiOTP_utilisateurId_idx" ON "DefiOTP"("utilisateurId");

-- CreateIndex
CREATE INDEX "DefiOTP_expireLe_idx" ON "DefiOTP"("expireLe");

-- CreateIndex
CREATE INDEX "Tentative_debut_idx" ON "Tentative"("debut");

-- CreateIndex
CREATE INDEX "JournalTechnique_date_idx" ON "JournalTechnique"("date");

-- CreateIndex
CREATE INDEX "JournalTechnique_niveau_date_idx" ON "JournalTechnique"("niveau", "date");

-- CreateIndex
CREATE UNIQUE INDEX "Paiement_waveSessionId_key" ON "Paiement"("waveSessionId");

-- CreateIndex
CREATE INDEX "Paiement_utilisateurId_creeLe_idx" ON "Paiement"("utilisateurId", "creeLe");

-- CreateIndex
CREATE INDEX "Paiement_statut_creeLe_idx" ON "Paiement"("statut", "creeLe");

-- CreateIndex
CREATE UNIQUE INDEX "Abonnement_paiementId_key" ON "Abonnement"("paiementId");

-- CreateIndex
CREATE INDEX "Abonnement_utilisateurId_fin_idx" ON "Abonnement"("utilisateurId", "fin");

-- CreateIndex
CREATE UNIQUE INDEX "Contenu_type_ordre_key" ON "Contenu"("type", "ordre");

-- CreateIndex
CREATE INDEX "Progression_contenuId_idx" ON "Progression"("contenuId");

-- CreateIndex
CREATE INDEX "ScoreChangement_utilisateurId_accordAId_accordBId_idx" ON "ScoreChangement"("utilisateurId", "accordAId", "accordBId");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DefiOTP" ADD CONSTRAINT "DefiOTP_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Paiement" ADD CONSTRAINT "Paiement_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Paiement" ADD CONSTRAINT "Paiement_formuleId_fkey" FOREIGN KEY ("formuleId") REFERENCES "Formule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Abonnement" ADD CONSTRAINT "Abonnement_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Abonnement" ADD CONSTRAINT "Abonnement_paiementId_fkey" FOREIGN KEY ("paiementId") REFERENCES "Paiement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Progression" ADD CONSTRAINT "Progression_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Progression" ADD CONSTRAINT "Progression_contenuId_fkey" FOREIGN KEY ("contenuId") REFERENCES "Contenu"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScoreChangement" ADD CONSTRAINT "ScoreChangement_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScoreChangement" ADD CONSTRAINT "ScoreChangement_accordAId_fkey" FOREIGN KEY ("accordAId") REFERENCES "Contenu"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScoreChangement" ADD CONSTRAINT "ScoreChangement_accordBId_fkey" FOREIGN KEY ("accordBId") REFERENCES "Contenu"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JourPratique" ADD CONSTRAINT "JourPratique_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ── Règles vérifiées par la base elle-même ──
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Utilisateur" ADD CONSTRAINT email_minuscules CHECK (email = lower(email));
ALTER TABLE "Formule" ADD CONSTRAINT formule_valide CHECK (prix >= 100 AND mois BETWEEN 1 AND 12);
ALTER TABLE "Paiement" ADD CONSTRAINT paiement_valide CHECK (montant >= 100 AND mois BETWEEN 1 AND 12);
ALTER TABLE "Paiement" ADD CONSTRAINT paye_date CHECK ((statut = 'paye') = ("payeLe" IS NOT NULL));
ALTER TABLE "Abonnement" ADD CONSTRAINT periode_valide CHECK (fin > debut);
-- Deux périodes d'un même élève ne se chevauchent jamais : un renouvellement anticipé s'ajoute à la suite.
ALTER TABLE "Abonnement" ADD CONSTRAINT periodes_distinctes
  EXCLUDE USING gist ("utilisateurId" WITH =, tsrange(debut, fin) WITH &&) WHERE ("annuleLe" IS NULL);
ALTER TABLE "ScoreChangement" ADD CONSTRAINT score_valide CHECK (score BETWEEN 0 AND 200 AND "accordAId" COLLATE "C" < "accordBId" COLLATE "C");
ALTER TABLE "JourPratique" ADD CONSTRAINT secondes_valides CHECK (secondes BETWEEN 0 AND 86400);

-- ── Sécurité par ligne, comme sur KEUR GUI ──
-- Le serveur du site, propriétaire des tables, filtre lui-même par compte. Tout autre rôle ne voit que les lignes
-- de l'élève désigné par set_config('app.utilisateur_id', …), en lecture seule, et rien de personnel sans lui.
CREATE FUNCTION app_utilisateur_id() RETURNS text LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.utilisateur_id', true), '') $$;

ALTER TABLE "Utilisateur" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Session" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DefiOTP" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Tentative" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "JournalTechnique" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Formule" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Paiement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Abonnement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Contenu" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Progression" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ScoreChangement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "JourPratique" ENABLE ROW LEVEL SECURITY;
-- Session, DefiOTP, Tentative et JournalTechnique : aucune règle, donc fermées à tout autre rôle.
CREATE POLICY soi_meme ON "Utilisateur" FOR SELECT USING (id = app_utilisateur_id());
CREATE POLICY proprietaire ON "Paiement" FOR SELECT USING ("utilisateurId" = app_utilisateur_id());
CREATE POLICY proprietaire ON "Abonnement" FOR SELECT USING ("utilisateurId" = app_utilisateur_id());
CREATE POLICY proprietaire ON "Progression" FOR SELECT USING ("utilisateurId" = app_utilisateur_id());
CREATE POLICY proprietaire ON "ScoreChangement" FOR SELECT USING ("utilisateurId" = app_utilisateur_id());
CREATE POLICY proprietaire ON "JourPratique" FOR SELECT USING ("utilisateurId" = app_utilisateur_id());
CREATE POLICY en_vente ON "Formule" FOR SELECT USING (active);
CREATE POLICY contenu_autorise ON "Contenu" FOR SELECT USING (publie AND (acces = 'gratuit' OR EXISTS (
  SELECT 1 FROM "Abonnement" a WHERE a."utilisateurId" = app_utilisateur_id() AND a."annuleLe" IS NULL
    AND (now() AT TIME ZONE 'UTC') >= a.debut AND (now() AT TIME ZONE 'UTC') < a.fin)));

-- ── Formules de départ ──
INSERT INTO "Formule" (id, nom, prix, mois) VALUES ('premium-mois', 'Premium, 1 mois', 2000, 1), ('premium-an', 'Premium, 1 an', 20000, 12);
