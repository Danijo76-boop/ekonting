import { createHash } from "node:crypto";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { POST as activer } from "@/app/api/administration/activer/route";
import { PUT as comptes } from "@/app/api/administration/comptes/route";
import { PUT as contenus } from "@/app/api/administration/contenus/route";
import { PUT as formules } from "@/app/api/administration/formules/route";
import { PUT as reglagesRoute } from "@/app/api/administration/reglages/route";
import { POST as inscription } from "@/app/api/auth/inscription/route";
import { POST as supprimer } from "@/app/api/compte/supprimer/route";
import { GET as moi } from "@/app/api/auth/moi/route";
import { POST as partitions } from "@/app/api/partitions/route";
import { etatPremium } from "@/lib/serveur/abonnement";
import { db } from "@/lib/serveur/db";
import { changerReglages, REGLAGES, reglages } from "@/lib/serveur/reglages";
import { adresse, baseDisponible, eleveConnecte, MOT_DE_PASSE, nettoyer } from "../outils/base";
import { Navigateur } from "../outils/navigateur";

const ROUTES = [reglagesRoute, formules, contenus, comptes];

describe.skipIf(!baseDisponible)("administration", () => {
  const remettre = async () => {
    await changerReglages(Object.fromEntries(Object.entries(REGLAGES).map(([k, c]) => [k, c.defaut])));
    await db.reglage.deleteMany();
  };
  const administrateur = async () => {
    const a = await eleveConnecte();
    await db.utilisateur.update({ where: { id: a.compte.id }, data: { role: "admin" } });
    return a;
  };
  beforeAll(remettre);
  afterEach(async () => {
    await remettre();
    await nettoyer();
  });
  afterAll(nettoyer);

  it("reste fermée à un visiteur et à un élève", async () => {
    const { nav } = await eleveConnecte();
    for (const r of ROUTES) {
      expect((await new Navigateur().appeler(r, {})).status).toBe(401);
      expect((await nav.appeler(r, { valeurs: { annonce: "x" }, id: "accord-e", acces: "gratuit" })).status).toBe(403);
    }
    expect((await reglages()).annonce).toBe("");
  });

  it("le code d'activation nomme le premier administrateur, une seule fois", async () => {
    process.env.CODE_ADMIN_EMPREINTE = createHash("sha256").update("ABCDE12345").digest("hex");
    try {
      const a = await eleveConnecte(),
        b = await eleveConnecte();
      expect((await new Navigateur().appeler(activer, { code: "ABCDE-12345" })).status).toBe(401);
      expect((await a.nav.appeler(activer, { code: "FAUX" })).status).toBe(403);
      expect((await a.nav.appeler(activer, { code: "abcde-12345" })).status).toBe(200);
      expect((await db.utilisateur.findUniqueOrThrow({ where: { id: a.compte.id } })).role).toBe("admin");
      expect((await b.nav.appeler(activer, { code: "ABCDE-12345" })).status).toBe(409);
      // Même sans administrateur, le code ne resservira pas.
      await db.utilisateur.update({ where: { id: a.compte.id }, data: { role: "eleve" } });
      expect((await b.nav.appeler(activer, { code: "ABCDE-12345" })).status).toBe(409);
      for (let i = 0; i < 4; i++) await b.nav.appeler(activer, { code: "FAUX" });
      expect((await b.nav.appeler(activer, { code: "FAUX" })).status).toBe(429);
    } finally {
      delete process.env.CODE_ADMIN_EMPREINTE;
    }
  });

  it("change les réglages, les applique et refuse les valeurs hors limites", async () => {
    const { nav } = await administrateur();
    const poser = (valeurs: unknown) => nav.appeler(reglagesRoute, { valeurs });
    for (const v of [{ inconnu: 1 }, { _activation: "x" }, { partitionsMax: 0 }, { partitionsMax: "5" }, { inactiviteMinutes: 1.5 }, { inscriptionsOuvertes: "oui" }, { siteWeb: "javascript:alert(1)" }, { whatsapp: "771234567" }, { email: "x" }, { annonce: "x".repeat(201) }, []])
      expect([v, (await poser(v)).status]).toEqual([v, 400]);
    // Une seule erreur : rien n'est changé.
    await poser({ annonce: "Bonjour", partitionsMax: 0 });
    expect((await reglages()).annonce).toBe("");

    expect((await poser({ annonce: "  Bonjour   à tous ", partitionsMax: 1, inscriptionsOuvertes: false, telephone: "+221 77 000 00 00" })).corps).toEqual({ ok: true, changes: 4 });
    expect(await reglages()).toMatchObject({ annonce: "Bonjour à tous", telephone: "+221 77 000 00 00", ville: "Dakar, Sénégal" });
    const P = { titre: "Essai", tonalite: "C", mesure: "4/4", tempo: 80, partition: "C4w" };
    expect((await nav.appeler(partitions, P)).status).toBe(201);
    expect((await nav.appeler(partitions, P)).status).toBe(409);
    const nouveau = { nom: "Awa Diop", email: adresse(), motDePasse: MOT_DE_PASSE, telephone: "771234567" };
    expect((await new Navigateur().appeler(inscription, nouveau)).status).toBe(403);
    await poser({ inscriptionsOuvertes: true });
    expect((await new Navigateur().appeler(inscription, nouveau)).status).toBe(201);
  });

  it("nomme, retire, suspend, réactive ; jamais son propre compte", async () => {
    const a = await administrateur(),
      b = await eleveConnecte(),
      agir = (action: string, id = b.compte.id, nav = a.nav, mois?: number) => nav.appeler(comptes, { id, action, mois });
    for (const x of ["nommer", "retirer", "suspendre"]) expect((await agir(x, a.compte.id)).status).toBe(400);
    expect((await agir("nommer", "absent")).status).toBe(404);
    expect((await agir("effacer")).status).toBe(400);

    expect((await agir("nommer")).status).toBe(200);
    expect((await agir("suspendre")).status).toBe(400);
    expect((await b.nav.appeler(supprimer, { motDePasse: MOT_DE_PASSE })).status).toBe(400);
    expect((await agir("retirer")).status).toBe(200);
    expect((await agir("nommer", a.compte.id, b.nav)).status).toBe(403);

    expect((await agir("suspendre")).status).toBe(200);
    expect(await db.session.count({ where: { utilisateurId: b.compte.id } })).toBe(0);
    expect((await agir("nommer")).status).toBe(400);
    expect((await b.nav.appeler(partitions, {})).status).toBe(401);
    expect((await agir("reactiver")).status).toBe(200);
    expect((await db.utilisateur.findUniqueOrThrow({ where: { id: b.compte.id } })).suspendu).toBe(false);
    expect((await a.nav.appeler(moi)).status).toBe(200);
  });

  it("deux administrateurs ne peuvent pas se retirer le rôle en même temps", async () => {
    const a = await administrateur(),
      b = await administrateur();
    const { agirSurCompte } = await import("@/lib/serveur/administration");
    const r = await Promise.all([agirSurCompte(a.compte, b.compte.id, "retirer", 0), agirSurCompte(b.compte, a.compte.id, "retirer", 0)]);
    expect(r.filter((x) => x.ok)).toHaveLength(1);
    expect(await db.utilisateur.count({ where: { id: { in: [a.compte.id, b.compte.id] }, role: "admin" } })).toBe(1);
  });

  it("offre Premium et ne reprend que ce qui a été offert", async () => {
    const a = await administrateur(),
      { compte } = await eleveConnecte(),
      agir = (action: string, mois?: unknown) => a.nav.appeler(comptes, { id: compte.id, action, mois });
    for (const m of [0, 13, 1.5, "x", undefined]) expect((await agir("offrir", m)).status).toBe(400);
    expect((await agir("offrir", 2)).status).toBe(200);
    expect((await etatPremium(compte.id)).premium).toBe(true);
    expect((await agir("reprendre")).status).toBe(200);
    expect((await etatPremium(compte.id)).premium).toBe(false);
    const p = await db.paiement.create({ data: { utilisateurId: compte.id, formuleId: "premium-mois", montant: 2000, mois: 1, statut: "paye", payeLe: new Date() } });
    await db.abonnement.create({ data: { utilisateurId: compte.id, paiementId: p.id, debut: new Date(), fin: new Date(Date.now() + 86_400_000) } });
    expect((await agir("reprendre")).status).toBe(400);
    expect((await etatPremium(compte.id)).premium).toBe(true);
  });

  it("change le prix d'une formule et l'accès d'un contenu, pas le début du cours", async () => {
    const { nav } = await administrateur();
    const avant = await db.formule.findUniqueOrThrow({ where: { id: "premium-mois" } });
    try {
      for (const f of [{ prix: 0 }, { prix: "2500" }, { nom: "" }, { active: "oui" }, { id: "x" }]) expect((await nav.appeler(formules, { ...avant, ...f })).status).toBeGreaterThanOrEqual(400);
      expect((await nav.appeler(formules, { ...avant, prix: 2500 })).status).toBe(200);
      expect((await db.formule.findUniqueOrThrow({ where: { id: "premium-mois" } })).prix).toBe(2500);
    } finally {
      await db.formule.update({ where: { id: avant.id }, data: avant });
    }
    const acces = async (id: string) => (await db.contenu.findUniqueOrThrow({ where: { id } })).acces;
    expect((await nav.appeler(contenus, { id: "accord-em", acces: "premium" })).status).toBe(400);
    expect((await nav.appeler(contenus, { id: "gamme-do", acces: "gratuit" })).status).toBe(404);
    expect((await nav.appeler(contenus, { id: "accord-e", acces: "gratuit" })).status).toBe(200);
    expect(await acces("accord-e")).toBe("gratuit");
    expect((await nav.appeler(contenus, { id: "accord-e", acces: "premium" })).status).toBe(200);
    expect(await acces("accord-e")).toBe("premium");
  });
});
