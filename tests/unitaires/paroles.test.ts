import { describe, expect, it } from "vitest";
import { duree, ecrire, lire, monter, transposer } from "@/public/js/musique.js";
import { chantables, copierParoles, couperMot, couperTexte, decaler, lignesDe, mettre, poserLues, poserTexte, syllabes, texteDe } from "@/public/js/paroles.js";

type Note = { p?: string[] };
const p = (bars: Note[][], c = 0) => bars.flat().map((n) => n.p?.[c] ?? "");

describe("paroles", () => {
  it("découpe un texte en syllabes", () => {
    expect(syllabes("Sei-gneur, prends pi-tié !")).toEqual(["Sei-", "gneur,", "prends", "pi-", "tié !"]);
    expect(syllabes("1. Ad - mi - ra-ble _ « Oui »")).toEqual(["1. Ad-", "mi-", "ra-", "ble", "_", "« Oui »"]);
    expect(syllabes("  ")).toEqual([]);
  });
  it("pose une syllabe par note, sans les silences ni les notes liées", () => {
    const b = lire("C5q~ C5q Rq D5q | E5h F5h");
    expect(chantables(b)).toHaveLength(4);
    expect(poserTexte(b, "Sei-gneur, _ oui")).toBe(0);
    expect(p(b)).toEqual(["Sei-", "", "", "gneur,", "", "oui"]);
    expect(texteDe(b)).toBe("Sei-gneur, _ oui");
    expect(poserTexte(b, "un deux trois quatre cinq")).toBe(1);
    expect(poserTexte(b, "un")).toBe(-3);
    poserTexte(b, "");
    expect(p(b).some(Boolean)).toBe(false);
  });
  it("garde les couplets et les accents à l'enregistrement, et refuse les signes du format", () => {
    const b = lire("{Refrain}[Am]C5q. D5et~ E5q@4.5 Rq");
    poserTexte(b, "É-toi-le", 0);
    poserTexte(b, "ño ga", 2);
    mettre(b[0][0], 1, ' a"b|c/d_e ');
    const t = ecrire(b);
    expect(t).toBe('{Refrain}[Am]C5q."É-/abc⁄de/ño" D5et~"toi-//ga" E5q@4.5 Rq');
    expect(ecrire(lire(t))).toBe(t);
    expect(p(lire(t), 2).slice(0, 2)).toEqual(["ño", "ga"]);
    expect(() => lire('C5q"a b"')).toThrow();
  });
  it("suit les notes quand on les change", () => {
    const b = lire('C5q"Sei-" D5q"gneur"');
    monter(b[0][0], 2, 0);
    transposer(b, "C", 1);
    expect(p(b)).toEqual(["Sei-", "gneur"]);
  });
  it("décale les paroles, sans perdre la dernière", () => {
    const b = lire("C5q D5q E5q F5q");
    poserTexte(b, "a b c");
    decaler(b, 1, 1);
    expect(p(b)).toEqual(["a", "", "b", "c"]);
    expect(decaler(b, 0, 1)).toBe(false);
    decaler(b, 1, -1);
    expect(p(b)).toEqual(["a", "b", "c", ""]);
  });
  it("recopie les paroles aux notes chantées en même temps", () => {
    const a = lire("C5q D5q E5h"),
      b = lire("A4h Rq C5q");
    poserTexte(a, "un deux trois");
    copierParoles(a, b, duree);
    expect(p(b)).toEqual(["un", "", ""]);
  });
  it("coupe les mots français comme on les chante", () => {
    for (const [m, c] of [
      ["Seigneur,", "Sei-gneur,"],
      ["admirable", "ad-mi-ra-ble"],
      ["l’humilité", "l’hu-mi-li-té"],
      ["aujourd’hui", "au-jour-d’hui"],
      ["donne", "don-ne"],
      ["paix", "paix"],
      ["qu’il", "qu’il"],
      ["quatre", "qua-tre"],
      ["joyeux", "jo-yeux"],
      ["Noël", "No-ël"],
      ["musique", "mu-si-que"],
      ["Dieu", "Dieu"],
      ["Ressuscité !", "Res-sus-ci-té !"],
      ["Sei-gneur", "Sei-gneur"],
    ])
      expect([m, couperTexte(m)]).toEqual([m, c]);
    expect(couperMot("1.")).toBe("1.");
  });
  it("range les mots lus sous les notes et écarte accords et dédicaces", () => {
    const d = 10,
      zone = { page: 0, systeme: 0, rang: 0, d, x0: 0, x1: 600, y0: 0, y1: 140 },
      mot = (t: string, x: number, y: number) => ({ t, x0: x - t.length * 3, x1: x + t.length * 3, y, h: 12 }),
      xs = [50, 120, 200, 280, 400],
      mots = [...["Ad", "mi", "ra", "ble", "Dieu"].map((t, i) => mot(t, xs[i] + 3, 50)), ...["2.Fais", "le", "bien", "pour", "nous"].map((t, i) => mot(t, xs[i], 75)), mot("Do", 50, 125), mot("Sol", 280, 125)];
    expect(lignesDe(zone, mots)).toHaveLength(2);
    const notes = xs.map((x) => ({ x, d: "q" }) as { x: number; p?: string[] }),
      silence = { x: 340, silence: true };
    const voix = [{ mesures: [{ page: 0, systeme: 0, rang: 0, notes: [...notes.slice(0, 4), silence, notes[4]] }] }];
    expect(poserLues(voix, [{ ...zone, mots }])).toBe(10);
    expect(notes.map((n) => n.p?.[0])).toEqual(["Ad", "mi", "ra", "ble", "Dieu"]);
    // Un texte qui ne suit pas les notes n'est pas chanté.
    const dedicace = ["Hommage", "à", "la", "paroisse", "de", "Dakar"].map((t, i) => mot(t, 85 + i * 75, 50));
    expect(poserLues(voix, [{ ...zone, mots: dedicace }])).toBeLessThan(6);
  });
});
