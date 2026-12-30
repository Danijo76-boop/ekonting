import { createHmac } from "node:crypto";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { POST as supprimer } from "@/app/api/compte/supprimer/route";
import { GET as cours } from "@/app/api/cours/route";
import { GET as etat } from "@/app/api/paiements/[id]/route";
import { POST as payer } from "@/app/api/paiements/route";
import { POST as simuler } from "@/app/api/paiements/simulation/route";
import { POST as notification } from "@/app/api/paiements/wave/route";
import { POST as pratique } from "@/app/api/pratique/route";
import { PUT as progression } from "@/app/api/progression/route";
import { POST as scores } from "@/app/api/scores/route";
import { CONTENUS } from "@/prisma/contenu.mjs";
import { versJour } from "@/lib/dates";
import { confirmerPaiement } from "@/lib/serveur/abonnement";
import { db } from "@/lib/serveur/db";
import { baseDisponible, eleveConnecte, MOT_DE_PASSE, nettoyer } from "../outils/base";
import { Navigateur } from "../outils/navigateur";

type C = { id: string; verrouille: boolean; donnees: unknown };

async function abonner(nav: Navigateur, formuleId = "premium-mois") {
  const p = await nav.appeler(payer, { formuleId });
  expect(p.status).toBe(201);
  expect((await nav.appeler(simuler, { id: p.corps.id })).status).toBe(200);
  return p.corps.id as string;
}

// Fausse API Wave : renvoie ce qu'on lui dit, sans réseau.
function wave(reponse: object) {
  vi.stubEnv("WAVE_API_KEY", "cle-de-test");
  vi.stubEnv("WAVE_WEBHOOK_SECRET", "secret-de-test");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(reponse)),
  );
}

describe.skipIf(!baseDisponible)("contenu Premium", () => {
  afterAll(nettoyer);

  it("un visiteur ne reçoit rien", async () => expect((await new Navigateur().appeler(cours)).status).toBe(401));

  it("un compte gratuit ne reçoit aucune donnée Premium, un abonné reçoit tout", async () => {
    const { nav } = await eleveConnecte();
    const avant = (await nav.appeler(cours)).corps;
    expect(avant.premium).toBe(false);
    for (const c of avant.contenus as C[]) {
      const prevu = CONTENUS.find((x) => x.id === c.id)!.acces === "premium";
      expect([c.id, c.verrouille, c.donnees === null]).toEqual([c.id, prevu, prevu]);
    }
    const texte = JSON.stringify(avant);
    for (const m of CONTENUS.filter((x) => x.type === "morceau" && x.acces === "premium"))
      expect(texte).not.toContain((m.donnees as { partition: string }).partition.slice(0, 20));

    await abonner(nav);
    const apres = (await nav.appeler(cours)).corps;
    expect(apres.premium).toBe(true);
    expect((apres.contenus as C[]).every((c) => !c.verrouille && c.donnees)).toBe(true);
  });

  it("refuse de noter une progression ou un score sur un contenu fermé", async () => {
    const { compte, nav } = await eleveConnecte();
    expect((await nav.appeler(progression, { contenuId: "semaine-3", atteint: true })).status).toBe(403);
    expect((await nav.appeler(scores, { a: "accord-em", b: "accord-g", score: 20 })).status).toBe(403);
    expect((await nav.appeler(progression, { contenuId: "accord-em", atteint: true })).status).toBe(403);
    expect((await nav.appeler(progression, { contenuId: "semaine-1", atteint: true })).status).toBe(200);
    expect((await nav.appeler(progression, { contenuId: "semaine-1", atteint: true })).status).toBe(200);
    expect((await nav.appeler(scores, { a: "accord-em", b: "accord-am", score: 20 })).status).toBe(201);
    expect((await nav.appeler(scores, { a: "accord-em", b: "accord-am", score: 5000 })).status).toBe(403);
    expect(await db.progression.count({ where: { utilisateurId: compte.id } })).toBe(1);
  });

  it("additionne le temps de jeu du jour", async () => {
    const { nav } = await eleveConnecte();
    const jour = versJour(new Date());
    for (const secondes of [30, 45]) expect((await nav.appeler(pratique, { jour, secondes })).status).toBe(200);
    for (const secondes of [0, -5, 1.5, 9999]) expect((await nav.appeler(pratique, { jour, secondes })).status).toBe(400);
    expect((await nav.appeler(cours)).corps.jours).toEqual([{ jour, secondes: 75 }]);
  });
});

describe.skipIf(!baseDisponible)("paiement", () => {
  afterAll(nettoyer);
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("le prix vient de la base, pas de la requête", async () => {
    const { compte, nav } = await eleveConnecte();
    await nav.appeler(payer, { formuleId: "premium-an", montant: 1, prix: 1, mois: 1200 });
    expect(await db.paiement.findFirstOrThrow({ where: { utilisateurId: compte.id } })).toMatchObject({ montant: 20000, mois: 12, statut: "en_attente" });
    expect((await nav.appeler(payer, { formuleId: "inconnue" })).status).toBe(400);
  });

  it("un paiement ne sert qu'une fois, et seulement à son propriétaire", async () => {
    const a = await eleveConnecte();
    const b = await eleveConnecte();
    const p = (await a.nav.appeler(payer, { formuleId: "premium-mois" })).corps.id;
    expect((await b.nav.appeler(simuler, { id: p })).status).toBe(404);
    expect((await b.nav.appeler(etat, undefined, { id: p })).status).toBe(404);
    expect((await a.nav.appeler(simuler, { id: p })).status).toBe(200);
    expect((await a.nav.appeler(simuler, { id: p })).status).toBe(404);
    expect(await db.abonnement.count({ where: { utilisateurId: a.compte.id } })).toBe(1);
  });

  it("un renouvellement s'ajoute à la suite, et l'accès se ferme à l'échéance", async () => {
    const { compte, nav } = await eleveConnecte();
    await abonner(nav);
    await abonner(nav, "premium-an");
    const [un, deux] = await db.abonnement.findMany({ where: { utilisateurId: compte.id }, orderBy: { debut: "asc" } });
    expect(deux.debut).toEqual(un.fin);
    await db.abonnement.delete({ where: { id: deux.id } });
    await db.abonnement.update({ where: { id: un.id }, data: { debut: new Date(Date.now() - 2e9), fin: new Date(Date.now() - 1000) } });
    expect((await nav.appeler(cours)).corps.premium).toBe(false);
  });

  it("la simulation n'existe plus dès qu'une clé Wave est configurée, ni en production", async () => {
    const { nav } = await eleveConnecte();
    const p = (await nav.appeler(payer, { formuleId: "premium-mois" })).corps.id;
    vi.stubEnv("NODE_ENV", "production");
    expect((await nav.appeler(simuler, { id: p })).status).toBe(404);
    expect((await nav.appeler(payer, { formuleId: "premium-mois" })).status).toBe(503);
    vi.unstubAllEnvs();
    vi.stubEnv("WAVE_API_KEY", "cle");
    expect((await nav.appeler(simuler, { id: p })).status).toBe(404);
  });

  it("n'ouvre l'accès que si Wave confirme le bon montant et la bonne référence", async () => {
    const { compte, nav } = await eleveConnecte();
    wave({ id: `cos-${compte.id}`, wave_launch_url: "https://pay.wave.com/c/test" });
    const { id } = (await nav.appeler(payer, { formuleId: "premium-mois" })).corps;
    const ouvert = () => db.abonnement.count({ where: { utilisateurId: compte.id } });

    wave({ payment_status: "processing", checkout_status: "open", client_reference: id, amount: "2000" });
    expect((await nav.appeler(etat, undefined, { id })).corps.statut).toBe("en_attente");
    wave({ payment_status: "succeeded", checkout_status: "complete", client_reference: id, amount: "1" });
    await confirmerPaiement(id);
    wave({ payment_status: "succeeded", checkout_status: "complete", client_reference: "un-autre", amount: "2000" });
    await confirmerPaiement(id);
    expect(await ouvert()).toBe(0);

    wave({ payment_status: "succeeded", checkout_status: "complete", client_reference: id, amount: "2000" });
    // Notification et page de retour arrivent en même temps : une seule période.
    await Promise.all([confirmerPaiement(id), confirmerPaiement(id), confirmerPaiement(id)]);
    expect(await ouvert()).toBe(1);
  });

  it("refuse une notification Wave non signée ou falsifiée", async () => {
    const { compte, nav } = await eleveConnecte();
    wave({ id: `cos-${compte.id}`, wave_launch_url: "https://pay.wave.com/c/test" });
    const { id } = (await nav.appeler(payer, { formuleId: "premium-mois" })).corps;
    wave({ payment_status: "succeeded", checkout_status: "complete", client_reference: id, amount: "2000" });
    const corps = JSON.stringify({ data: { client_reference: id } });
    const envoyer = (signature?: string) =>
      notification(
        new Request("http://localhost:3000/api/paiements/wave", { method: "POST", body: corps, headers: signature ? { "wave-signature": signature } : {} }),
        {},
      );
    expect((await envoyer()).status).toBe(401);
    expect((await envoyer(`t=1,v1=${"0".repeat(64)}`)).status).toBe(401);
    expect(await db.abonnement.count({ where: { utilisateurId: compte.id } })).toBe(0);
    const v1 = createHmac("sha256", "secret-de-test")
      .update("1" + corps)
      .digest("hex");
    expect((await envoyer(`t=1,v1=${v1}`)).status).toBe(200);
    expect(await db.abonnement.count({ where: { utilisateurId: compte.id } })).toBe(1);
  });
});

describe.skipIf(!baseDisponible)("suppression du compte", () => {
  afterAll(nettoyer);

  it("demande le mot de passe, puis efface tout pour un compte gratuit", async () => {
    const { compte, nav } = await eleveConnecte();
    expect((await nav.appeler(supprimer, { motDePasse: "faux" })).status).toBe(401);
    expect((await nav.appeler(supprimer, { motDePasse: MOT_DE_PASSE })).status).toBe(200);
    expect(await db.utilisateur.findUnique({ where: { id: compte.id } })).toBeNull();
  });

  it("garde les paiements d'un abonné, sans aucune donnée personnelle", async () => {
    const { compte, nav } = await eleveConnecte();
    await abonner(nav);
    await nav.appeler(progression, { contenuId: "semaine-1", atteint: true });
    expect((await nav.appeler(supprimer, { motDePasse: MOT_DE_PASSE })).status).toBe(200);
    const reste = await db.utilisateur.findUniqueOrThrow({ where: { id: compte.id }, include: { paiements: true, progressions: true, sessions: true } });
    expect(reste).toMatchObject({ nom: "Compte supprimé", whatsapp: null, suspendu: true, progressions: [], sessions: [] });
    expect(reste.email).not.toBe(compte.email);
    expect(reste.motDePasseHash).not.toBe(compte.motDePasseHash);
    expect(reste.paiements).toHaveLength(1);
  });
});
