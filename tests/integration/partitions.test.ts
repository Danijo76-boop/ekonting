import { afterAll, describe, expect, it } from "vitest";
import { POST as supprimerCompte } from "@/app/api/compte/supprimer/route";
import { DELETE, GET, POST } from "@/app/api/partitions/route";
import { db } from "@/lib/serveur/db";
import { MAX_PARTITIONS } from "@/lib/serveur/partitions";
import { baseDisponible, eleveConnecte, MOT_DE_PASSE, nettoyer } from "../outils/base";
import { Navigateur } from "../outils/navigateur";

const P = { titre: "Essai", auteur: "Moi", compositeur: "Elle", arrangeur: null, signature: "Lui", tonalite: "F", mesure: "2/4", tempo: 80, partition: "[F]F4q G4q | A4h" };

describe.skipIf(!baseDisponible)("partitions personnelles", () => {
  afterAll(nettoyer);

  it("sans connexion, rien ne se lit ni ne s'écrit", async () => {
    const v = new Navigateur();
    expect((await v.appeler(GET)).status).toBe(401);
    expect((await v.appeler(POST, P)).status).toBe(401);
    expect((await v.appeler(DELETE, { id: "x" })).status).toBe(401);
  });

  it("crée, modifie, liste et supprime ; un autre compte n'y a pas accès", async () => {
    const a = (await eleveConnecte()).nav,
      b = (await eleveConnecte()).nav;
    const c = await a.appeler(POST, P);
    expect(c.status).toBe(201);
    const id = c.corps.id as string;
    expect((await a.appeler(POST, { ...P, id, titre: "Changé" })).status).toBe(200);
    expect((await a.appeler(GET)).corps.partitions).toEqual([{ ...P, id, titre: "Changé", voix: null }]);

    expect((await b.appeler(GET)).corps.partitions).toEqual([]);
    expect((await b.appeler(POST, { ...P, id, titre: "Volé" })).status).toBe(404);
    expect((await b.appeler(DELETE, { id })).status).toBe(404);

    expect((await a.appeler(DELETE, { id })).status).toBe(200);
    expect((await a.appeler(GET)).corps.partitions).toEqual([]);
  });

  it("refuse une partition illisible", async () => {
    const { nav } = await eleveConnecte();
    for (const faux of [{ titre: "" }, { titre: "x".repeat(101) }, { signature: "x".repeat(101) }, { compositeur: 3 }, { tonalite: "H" }, { mesure: "5/4" }, { tempo: 10 }, { tempo: "80" }, { partition: "<b>" }, { partition: "" }, { partition: "C4q ".repeat(1600) }])
      expect([faux, (await nav.appeler(POST, { ...P, ...faux })).status]).toEqual([faux, 400]);
  });

  it("garde toutes les voix d'un chœur et refuse une voix abîmée", async () => {
    const { nav } = await eleveConnecte();
    const { partition: _p, ...base } = P;
    const voix = [
      { nom: "Soprano", octave: 0, partition: "[F]F4q G4q | A4h" },
      { nom: "Basse", octave: 1, partition: "[F]F3q E3q | F3h" },
    ];
    const c = await nav.appeler(POST, { ...base, voix });
    expect(c.status).toBe(201);
    expect((await nav.appeler(GET)).corps.partitions).toEqual([{ ...P, id: c.corps.id, voix }]);
    for (const faux of [[], [voix[0]], [voix[0], { ...voix[1], partition: "<b>" }], [voix[0], { ...voix[1], nom: "" }], [voix[0], { ...voix[1], octave: 9 }], [voix[0], null], Array(9).fill(voix[0]), "x"])
      expect([faux, (await nav.appeler(POST, { ...base, voix: faux })).status]).toEqual([faux, 400]);
    // Revenir à une seule mélodie efface les autres voix.
    expect((await nav.appeler(POST, { ...P, id: c.corps.id })).status).toBe(200);
    expect((await nav.appeler(GET)).corps.partitions[0].voix).toBeNull();
  });

  it("limite le nombre de partitions et les efface avec le compte", async () => {
    const { nav, compte } = await eleveConnecte();
    await db.partitionPerso.createMany({ data: Array.from({ length: MAX_PARTITIONS }, () => ({ ...P, utilisateurId: compte.id })) });
    expect((await nav.appeler(POST, P)).status).toBe(409);
    expect((await nav.appeler(supprimerCompte, { motDePasse: MOT_DE_PASSE })).status).toBe(200);
    expect(await db.partitionPerso.count({ where: { utilisateurId: compte.id } })).toBe(0);
  });
});
