import { describe, expect, it } from "vitest";
import { CONTENUS } from "@/prisma/contenu.mjs";
import { lirePage, lireVoix, melodie } from "@/public/js/lecture.js";
import * as M from "@/public/js/musique.js";

type Morceau = { titre: string; donnees: { partition: string; tonalite: string; mesure: string; sons?: Record<string, number[]> } };

describe("format des morceaux", () => {
  it("relit ce qu'il écrit, avec bémols, triolets, liaisons et repères", () => {
    const t = "{Verset_1}[Bbm7]Bb4e. C5s D5q~ | D5et E5et F#4et Rq | E4h@0.0";
    expect(M.ecrire(M.lire(t))).toBe(t);
  });
  it("refuse une note illisible", () => expect(() => M.lire("H4q")).toThrow());
  it("place la tablature en première position", () => {
    const n = (t: string) => M.lire(t)[0][0] as { s: number; f: number; m: number };
    expect([n("E3q").s, n("E3q").f]).toEqual([0, 0]);
    expect([n("Bb4q").s, n("Bb4q").f]).toEqual([3, 3]);
    expect([n("F5q").s, n("F5q").f]).toEqual([5, 1]);
  });
  it("signale les mesures fausses, pas les levées", () => {
    expect([...M.mesuresFausses(M.lire("C4q | C4q C4q C4q C4q | C4q C4q C4q C4q C4q | C4h."), "4/4")]).toEqual([2]);
  });
});

describe("morceaux du cours", () => {
  const morceaux = CONTENUS.filter((c) => c.type === "morceau") as unknown as Morceau[];
  it.each(morceaux.map((m) => [m.titre, m] as const))("%s est jouable", (_t, m) => {
    const bars = M.lire(m.donnees.partition);
    expect(M.TONALITES).toContain(m.donnees.tonalite);
    for (const n of bars.flat()) if (n.l !== "R") expect(n.f).toBeLessThanOrEqual(5);
    for (const a of M.accordsDe(bars)) expect(m.donnees.sons?.[a] ?? M.sonsDe(a), a).toBeTruthy();
  });
});

describe("accords", () => {
  it("connaît les positions ouvertes et construit les barrés", () => {
    expect(M.position("Am")!.cases).toEqual([-1, 0, 2, 2, 1, 0]);
    expect(M.position("F")!.cases).toEqual([1, 3, 3, 2, 1, 1]);
    expect(M.position("Cm")!.cases).toEqual([-1, 3, 5, 5, 4, 3]);
    expect(M.position("Z")).toBeNull();
  });
  it("chaque position ne contient que des notes de l'accord", () => {
    const deg: Record<string, number[]> = { "": [0, 4, 7], m: [0, 3, 7], "7": [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], dim: [0, 3, 6], sus4: [0, 5, 7], "6": [0, 4, 7, 9] };
    for (const r of ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"])
      for (const [t, d] of Object.entries(deg)) {
        const { pc } = M.decouper(r + t)!;
        for (const m of M.sonsDe(r + t)!) expect(d, r + t).toContain((((m - pc) % 12) + 12) % 12);
      }
  });
  it("retrouve l'accord chanté par quatre voix", () => {
    const v = (...m: number[]) => m.map((x) => ({ t: 0, d: 4, m: x }));
    const bars = M.trouverAccords(M.lire("Eb4w | F4w"), [v(48, 55, 60, 63), v(46, 53, 58, 65)], "Cm", "4/4");
    expect(M.accordsDe(bars)).toEqual(["Cm", "Bb"]);
  });
  it("propose un capodastre qui évite les barrés", () => {
    const c = M.capodastre(["Cm", "Eb", "Bb"], -3)!;
    expect(c.case).toBe(3);
    expect(c.jeu).toEqual(["Am", "C", "G"]);
  });
  it("transpose notes, accords et tonalité", () => {
    const b = M.lire("[Cm]C4q Eb4q [Bb]D4q");
    expect(M.transposer(b, "Cm", -3)).toBe("Am");
    expect(M.ecrire(b)).toBe("[Am]A3q C4q [G]B3q");
  });
});

/* Dessine une portée et des notes, comme une page imprimée. */
function page(notes: { x: number; pas: number; creux?: boolean; croche?: boolean }[], barres: number[]) {
  const w = 1400,
    h = 500,
    d = 20,
    haut = 200,
    data = new Uint8Array(w * h).fill(255);
  const noir = (x: number, y: number) => (data[Math.round(y) * w + Math.round(x)] = 0);
  const rect = (a: number, b: number, l: number, k: number) => {
    for (let y = b; y < b + k; y++) for (let x = a; x < a + l; x++) noir(x, y);
  };
  for (let k = 0; k < 5; k++) rect(60, haut + k * d - 1, 1280, 2);
  rect(60, haut, 2, 4 * d);
  // Clé de sol simplifiée : large, plus haute que la portée, avec sa boucle dessous.
  for (let y = haut - 30; y < haut + 5.4 * d; y++) rect(95 + Math.round(14 * Math.sin(y / 14)), y, 6, 1);
  rect(88, haut + 4.5 * d, 18, 10);
  for (const b of [...barres, 1338]) rect(b, haut, 3, 4 * d);
  for (const n of notes) {
    const cy = haut + 4 * d - (n.pas * d) / 2;
    for (let y = -d; y <= d; y++)
      for (let x = -d; x <= d; x++) {
        const u = x * Math.cos(-0.42) + y * Math.sin(-0.42),
          v = -x * Math.sin(-0.42) + y * Math.cos(-0.42);
        const dehors = (u / 13.4) ** 2 + (v / 9.6) ** 2,
          dedans = (u / 11) ** 2 + (v / 5) ** 2;
        if (dehors <= 1 && !(n.creux && dedans < 1)) noir(n.x + x, cy + y);
        else if (n.creux && dedans < 1) data[(cy + y) * w + n.x + x] = 255;
      }
    rect(n.x + 11, cy - 3.5 * d, 2, 3.4 * d);
    if (n.croche) for (let y = 0; y < 34; y++) rect(n.x + 13, cy - 3.5 * d + y, Math.max(3, 14 - Math.abs(y - 10)), 1);
  }
  return { w, h, data };
}

describe("lecture d'une image", () => {
  it("trouve portée, mesures, hauteurs et durées", () => {
    const r = lirePage(page([{ x: 260, pas: 0 }, { x: 380, pas: 2 }, { x: 500, pas: 3, creux: true }, { x: 760, pas: 4 }, { x: 900, pas: 5, creux: true }, { x: 1100, pas: 1 }], [620])); // prettier-ignore
    expect(r.portees).toHaveLength(1);
    const m = melodie(r);
    expect(m.map((b) => (b.notes as { lettre: string; o: number; d: string }[]).map((n) => n.lettre + n.o + n.d).join(" "))).toEqual(["E4q G4q A4h", "B4q C5h F4q"]);
    const s = M.depuisLecture(m);
    expect(s.mesure).toBe("4/4");
  });
  it("une page blanche ne donne rien", () => {
    expect(lirePage({ w: 600, h: 400, data: new Uint8Array(240000).fill(255) }).portees).toHaveLength(0);
  });
});

describe("voix d'un chœur", () => {
  const n = (x: number, lettre: string, o: number, d: string) => ({ x, lettre, a: 0, o, d, point: false });
  it("ramène chaque voix sur le manche et garde sa hauteur chantée", () => {
    const voix = [{ t: 0, d: 4, m: 60 }];
    const r = M.depuisVoix([
      { nom: "Soprano", mesures: [{ armure: 0, voix, notes: [n(0, "G", 4, "w")] }] },
      { nom: "Basse", mesures: [{ armure: 0, voix, notes: [n(0, "C", 3, "w")] }] },
    ] as never);
    expect(r.voix.map((v: { nom: string; octave: number; bars: never }) => [v.nom, v.octave, M.ecrire(v.bars).replace(/\[.*?\]/, "")])).toEqual([
      ["Soprano", 0, "G4w"],
      ["Basse", 1, "C4w"],
    ]);
    expect(r.voix.map((v: { nom: string; octave: number; bars: never }) => M.chantee(v.bars[0][0], v.octave))).toEqual([67, 48]);
  });
  it("recopie les accords au même moment", () => {
    const b = M.lire("C4h E4q F4q");
    M.copierAccords(M.lire("[C]G4q G4q [F]A4h"), b);
    expect(M.ecrire(b)).toBe("[C]C4h [F]E4q F4q");
  });
  it("sépare deux voix écrites sur la même portée", () => {
    const im = page([{ x: 260, pas: 4 }, { x: 420, pas: 5 }, { x: 760, pas: 6 }, { x: 920, pas: 4 }], [620]); // prettier-ignore
    // Seconde voix : mêmes têtes, plus bas, hampe vers le bas.
    const bas = page([{ x: 260, pas: 0 }, { x: 420, pas: 1 }, { x: 760, pas: 2 }, { x: 920, pas: 0 }], [620]); // prettier-ignore
    const { w, h } = im;
    for (const [x, pas] of [[260, 0], [420, 1], [760, 2], [920, 0]]) { // prettier-ignore
      const cy = 280 - pas * 10;
      for (let y = cy - 14; y <= cy + 14; y++) for (let k = x - 14; k <= x + 10; k++) im.data[y * w + k] = Math.min(im.data[y * w + k], bas.data[y * w + k]);
      for (let y = cy + 2; y < Math.min(h, cy + 70); y++) for (const k of [x - 13, x - 12]) im.data[y * w + k] = 0;
    }
    const v = lireVoix([lirePage(im)]);
    expect(v.map((q) => [q.nom, q.mesures.map((m: { notes: unknown }) => (m.notes as { lettre: string; o: number }[]).map((x) => x.lettre + x.o).join(" ")).join(" | ")])).toEqual([
      ["Voix haute", "B4 C5 | D5 B4"],
      ["Voix basse", "E4 F4 | G4 E4"],
    ]);
  });
});

describe("qui chante", () => {
  const v = (nom: string, octave: number, t: string) => ({ nom, octave, bars: M.lire(t) });
  it("réunit les voix qui ont la même mélodie, à l'octave près, et repère celles qui se taisent", () => {
    const r = M.quiChante([
      v("Soprano", 0, "C5h D5h | C5w | E5h~ E5h | G4w"),
      v("Alto", 0, "A4h B4h | A4w | C5w | Rw"),
      v("Ténor", 1, "C5h D5h | Rw | E5w | Rw"),
      v("Basse", 1, "C4h E4h | Rw | E4w"),
    ]);
    expect(r).toEqual([
      { groupes: [[0, 2], [1], [3]], muettes: [] },
      { groupes: [[0], [1]], muettes: [2, 3] },
      { groupes: [[0, 2, 3], [1]], muettes: [] },
      { groupes: [[0]], muettes: [1, 2, 3] },
    ]);
  });
  it("donne une lettre par voix, ou un numéro si deux initiales sont pareilles", () => {
    expect(M.sigles(["Soprano", "Alto", "Ténor", "Basse"])).toEqual(["S", "A", "T", "B"]);
    expect(M.sigles(["Voix haute", "Voix basse"])).toEqual(["1", "2"]);
  });
});
