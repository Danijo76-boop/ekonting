import { afterAll, describe, expect, it } from "vitest";
import { POST as connexion } from "@/app/api/auth/connexion/route";
import { POST as inscription } from "@/app/api/auth/inscription/route";
import { GET as moi } from "@/app/api/auth/moi/route";
import { POST as oublie } from "@/app/api/auth/mot-de-passe-oublie/route";
import { POST as nouveau } from "@/app/api/auth/mot-de-passe-oublie/valider/route";
import { POST as verifier } from "@/app/api/auth/otp/verifier/route";
import { db } from "@/lib/serveur/db";
import { adresse, baseDisponible, creerCompte, eleveConnecte, MOT_DE_PASSE, nettoyer } from "../outils/base";
import { Navigateur } from "../outils/navigateur";

describe.skipIf(!baseDisponible)("connexion", () => {
  afterAll(nettoyer);

  it("inscription : la session ne s'ouvre qu'après le code, et le compte est un simple élève", async () => {
    const nav = new Navigateur();
    const email = adresse();
    const r = await nav.appeler(inscription, { nom: "Awa", email, motDePasse: MOT_DE_PASSE, telephone: "77 123 45 67", role: "admin" });
    expect(r.status).toBe(201);
    expect((await nav.appeler(moi)).corps.utilisateur).toBeNull();
    const faux = r.corps.otp.codeDemo === "000000" ? "111111" : "000000";
    expect((await nav.appeler(verifier, { defi: r.corps.otp.defi, code: faux })).status).toBe(401);
    expect((await nav.appeler(verifier, { defi: r.corps.otp.defi, code: r.corps.otp.codeDemo })).status).toBe(200);
    expect((await nav.appeler(moi)).corps.utilisateur).toMatchObject({ email, role: "eleve" });
    expect(await db.utilisateur.findUniqueOrThrow({ where: { email } })).toMatchObject({ whatsapp: "+221771234567" });
  });

  it("même réponse pour un mauvais mot de passe et un compte inconnu, blocage au 8e essai", async () => {
    const compte = await creerCompte("+221770000001");
    const essai = (email: string, motDePasse = "Mauvais-mdp-1", ip?: string) => new Navigateur(ip).appeler(connexion, { email, motDePasse });
    expect((await essai(compte.email)).corps).toEqual((await essai(adresse())).corps);
    // Même adresse IP pour le compteur du compte ; on remet à zéro celui de l'IP pour ne tester que le premier.
    const ip = "test-ip-blocage";
    for (let i = 0; i < 8; i++) {
      await db.tentative.deleteMany({ where: { cle: `connexion-ip:${ip}` } });
      await essai(compte.email, undefined, ip);
    }
    await db.tentative.deleteMany({ where: { cle: `connexion-ip:${ip}` } });
    expect((await essai(compte.email, MOT_DE_PASSE, ip)).status).toBe(429); // même avec le bon mot de passe
    expect((await essai(compte.email, MOT_DE_PASSE)).corps.otp.etape).toBe("code"); // ailleurs, la vraie personne entre
  });

  it("bloque une adresse IP après 5 essais en une minute", async () => {
    const nav = new Navigateur("test-ip-robot");
    for (let i = 0; i < 5; i++) expect((await nav.appeler(connexion, { email: adresse(), motDePasse: "Mauvais-mdp-1" })).status).toBe(401);
    expect((await nav.appeler(connexion, { email: adresse(), motDePasse: "Mauvais-mdp-1" })).status).toBe(429);
  });

  it("refuse une requête envoyée depuis un autre site", async () => {
    expect((await new Navigateur(undefined, "https://pirate.com").appeler(connexion, { email: adresse(), motDePasse: "x" })).status).toBe(403);
  });

  it("mot de passe oublié : ferme les autres sessions, et ne révèle pas quels comptes existent", async () => {
    const { compte, nav } = await eleveConnecte();
    const autre = new Navigateur();
    const r = await autre.appeler(oublie, { email: compte.email });
    const inconnu = await autre.appeler(oublie, { email: adresse() });
    expect(inconnu.status).toBe(r.status);
    const envoi = { email: compte.email, defi: r.corps.defi, code: r.corps.codeDemo, motDePasse: "Nouveau-Mdp-2027" };
    expect((await autre.appeler(nouveau, envoi)).status).toBe(200);
    expect((await nav.appeler(moi)).corps.utilisateur).toBeNull();
    expect((await autre.appeler(moi)).corps.utilisateur.email).toBe(compte.email);
    expect((await autre.appeler(nouveau, envoi)).status).toBe(401); // un code ne sert qu'une fois
  });

  it("ferme une session inactive ou un compte suspendu", async () => {
    const { compte, nav } = await eleveConnecte();
    await db.utilisateur.update({ where: { id: compte.id }, data: { suspendu: true } });
    expect((await nav.appeler(moi)).corps.utilisateur).toBeNull();
    await db.utilisateur.update({ where: { id: compte.id }, data: { suspendu: false } });
    await db.session.updateMany({ where: { utilisateurId: compte.id }, data: { derniereActivite: new Date(Date.now() - 40 * 60_000) } });
    expect((await nav.appeler(moi)).corps.utilisateur).toBeNull();
    expect(await db.session.count({ where: { utilisateurId: compte.id } })).toBe(0);
  });
});
