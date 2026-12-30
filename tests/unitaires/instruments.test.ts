import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error module de navigateur, sans types
import { accordUkulele, INSTRUMENTS, monture, placer, trousDe } from "../../public/js/instruments.js";
// @ts-expect-error module de navigateur, sans types
import { lire } from "../../public/js/musique.js";

describe("instruments", () => {
  const gamme = lire("C5q D5q E5q F5q | G5q A5q B5q C6q");
  const joues = (id: string, bars = gamme, octave = 0) => {
    const m = monture(id, bars, octave);
    return bars.flat().map(m.joue);
  };
  it("garde la guitare telle quelle", () => {
    expect(joues("guitare")).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
    expect(monture("guitare", gamme).clef).toBe("8vb");
  });
  it("joue la hauteur écrite au piano et au violon, la flûte une octave plus haut", () => {
    for (const id of ["piano", "violon", "flute"]) expect(joues(id, lire("C5q D5q E5q A5q"))[0]).toBe(id === "flute" ? 84 : 72);
  });
  it("suit la vraie hauteur d'une voix grave montée d'une octave", () => {
    expect(joues("piano", gamme, 1)[0]).toBe(60);
    expect(joues("piano", gamme, 2)[0]).toBe(48);
  });
  it("change d'octave quand la mélodie sort de l'étendue", () => {
    expect(joues("basse")[0]).toBe(36);
    expect(joues("violon")[0]).toBe(60);
    expect(monture("ukulele", lire("E3q C6q")).dehors).toBe(1);
    expect(joues("ukulele", lire("C4q E4q G4q C5q"))).toEqual([60, 64, 67, 72]);
    expect(monture("flute", lire("C4q E4q")).dehors).toBe(0);
  });
  it("place les notes sur les cordes", () => {
    expect(placer("ukulele", 60)).toEqual({ corde: 2, case: 0 });
    expect(placer("ukulele", 67)).toEqual({ corde: 1, case: 3 });
    expect(placer("basse", 28)).toEqual({ corde: 3, case: 0 });
    expect(placer("violon", 71)).toEqual({ corde: 1, case: 2 });
    expect(placer("violon", 40)).toBeNull();
    const cordes = INSTRUMENTS.violon.cordes as [string, number][];
    for (let m = 55; m <= 83; m++) {
      const p = placer("violon", m)!;
      expect(cordes[p.corde][1] + p.case).toBe(m);
      expect(INSTRUMENTS.violon.doigts[p.case]).toBeDefined();
    }
  });
  it("dit le doigt à poser", () => {
    const b = lire("B4q E5q");
    const m = monture("violon", b);
    expect(b[0].map(m.dire)).toEqual([expect.stringContaining("corde de La, doigt 1"), expect.stringContaining("corde de Mi, à vide")]);
  });
  it("a un doigté de flûte différent pour chaque note de l'étendue", () => {
    const d = Array.from({ length: 22 }, (_, i) => trousDe(72 + i));
    expect(new Set(d).size).toBe(22);
    for (const x of d) expect(x).toMatch(/^[01m]{8}$/);
    expect(trousDe(71)).toBeNull();
    expect(trousDe(94)).toBeNull();
  });
  it("trouve les accords connus du ukulélé", () => {
    const attendu = { C: "0003", F: "2010", Am: "2000", G: "0232", E7: "1202", Dm: "2210", Bb: "3211" };
    for (const [nom, cases] of Object.entries(attendu)) expect(accordUkulele(nom).cases.join("")).toBe(cases);
    expect(accordUkulele("?")).toBeNull();
  });
  it("a tous les fichiers de sons annoncés", () => {
    for (const { sons } of Object.values(INSTRUMENTS) as { sons?: [string, number, number] }[])
      if (sons) for (let k = sons[1]; k <= sons[2]; k += 4) expect(existsSync(`public/audio/${sons[0]}/${k}.mp3`), `${sons[0]}/${k}`).toBe(true);
  });
});
