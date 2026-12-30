import { describe, expect, it } from "vitest";
import { estPagePublique, suiteSure } from "@/lib/acces";
import { ajouterMois, jourAcceptable, versJour } from "@/lib/dates";
import { sessionInactive } from "@/lib/inactivite";
import { refusMotDePasse } from "@/lib/serveur/securite";

describe("mots de passe", () => {
  it.each([
    ["court1", /au moins 10/],
    ["toutenlettresx", /chiffre/],
    ["password123", /trop courant/],
    ["aaaaaaaaa1", /trop simple/],
    ["awa.diop2026x", /adresse email/],
  ])("refuse « %s »", (m, attendu) => expect(refusMotDePasse(m, "awa.diop@exemple.sn")).toMatch(attendu));
  it("accepte un mot de passe solide", () => expect(refusMotDePasse("Teranga!2026zz", "awa.diop@exemple.sn")).toBeNull());
});

describe("dates", () => {
  it.each([
    ["2027-01-31", 1, "2027-02-28"],
    ["2028-02-29", 12, "2029-02-28"],
    ["2026-12-15", 1, "2027-01-15"],
  ])("%s + %i mois = %s", (d, m, attendu) => expect(versJour(ajouterMois(new Date(d), m))).toBe(attendu));
  it("n'accepte que le jour courant, à un jour près", () => {
    const m = new Date("2026-12-29T10:00:00Z");
    for (const j of ["2026-12-28", "2026-12-29", "2026-12-30"]) expect(jourAcceptable(j, m)).not.toBeNull();
    for (const j of ["2026-12-20", "2027-02-30", "hier", 5]) expect(jourAcceptable(j, m)).toBeNull();
  });
});

describe("navigation", () => {
  it.each(["//pirate.com", "/\\pirate.com", "https://pirate.com", "javascript:alert(1)", undefined, "/a\tb"])("n'emmène jamais vers « %s »", (s) =>
    expect(suiteSure(s)).toBe("/cours"),
  );
  it("garde une page du site", () => expect(suiteSure("/abonnement?a=1")).toBe("/abonnement?a=1"));
  it("réserve le cours et le compte aux personnes connectées", () => {
    expect(estPagePublique("/abonnement")).toBe(true);
    for (const p of ["/cours", "/compte", "/paiement/retour"]) expect(estPagePublique(p)).toBe(false);
  });
});

it("ferme une session après 30 minutes sans activité (et 5 de marge)", () => {
  const t = new Date();
  expect(sessionInactive(new Date(+t - 34 * 60_000), t, 30)).toBe(false);
  expect(sessionInactive(new Date(+t - 36 * 60_000), t, 30)).toBe(true);
});
