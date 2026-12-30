import { describe, expect, it } from "vitest";
import { lirePage, lireVoix } from "../../public/js/lecture.js";

/* Dessine une petite partition : deux portées aux lignes inégalement espacées, comme sur une capture d'écran. */
function dessiner() {
  const w = 1200,
    h = 520,
    d = 20,
    data = new Uint8Array(w * h).fill(255),
    noir = (x0: number, x1: number, y0: number, y1: number) => {
      for (let y = Math.round(y0); y <= Math.round(y1); y++) for (let x = Math.round(x0); x <= Math.round(x1); x++) data[y * w + x] = 0;
    },
    lignes = [0, 19, 40, 59, 78],
    portee = (y: number) => lignes.forEach((l) => noir(60, 1150, y + l - 1, y + l + 1)),
    hauteur = (y: number, pas: number) => y + 78 - pas * 9.75 + 1,
    tete = (x: number, y: number) => {
      for (let a = -14; a <= 14; a++)
        for (let b = -11; b <= 11; b++) {
          const u = a * Math.cos(0.42) - b * Math.sin(0.42),
            v = a * Math.sin(0.42) + b * Math.cos(0.42);
          if ((u / 13) ** 2 + (v / 9) ** 2 <= 1) data[Math.round(y + b) * w + x + a] = 0;
        }
    },
    diese = (x: number, y: number) => {
      noir(x - 5, x - 4, y - 27, y + 27);
      noir(x + 4, x + 5, y - 27, y + 27);
      for (let a = -9; a <= 9; a++) for (const s of [-9, 10]) noir(x + a, x + a, y + s - a * 0.3 - 3, y + s - a * 0.3 + 3);
    };
  const haut = 120,
    bas = 330;
  for (const y of [haut, bas]) {
    portee(y);
    noir(60, 62, haut, bas + 78);
    noir(700, 702, y, y + 78);
    noir(1148, 1150, y, y + 78);
  }
  // Boucle de la clé de sol sous la portée, et trois dièses à la clé sur chaque portée.
  noir(84, 104, haut - 10, haut + 96);
  noir(84, 104, bas + 2, bas + 50);
  [8, 5, 9].forEach((pas, i) => diese(140 + i * 21, hauteur(haut, pas)));
  [6, 3, 7].forEach((pas, i) => diese(140 + i * 21, hauteur(bas, pas)));
  const note = (x: number, y: number, monte: boolean) => {
    tete(x, y);
    if (monte) noir(x + 11, x + 12, y - 66, y);
    else noir(x - 12, x - 11, y, y + 66);
  };
  // Quatre noires par mesure : soprano, alto, ténor, basse.
  [280, 380, 480, 580, 770, 870, 970, 1070].forEach((x, i) => {
    note(x, hauteur(haut, 5 + (i % 2)), true);
    note(x, hauteur(haut, 1), false);
    note(x, hauteur(bas, 9), true);
    note(x, hauteur(bas, 3), false);
  });
  return { w, h, d, data };
}

describe("lecture d'une image", () => {
  it("lit l'armure et les quatre voix malgré des lignes inégales", () => {
    const voix = lireVoix([lirePage(dessiner())]) as { nom: string; mesures: { notes: { lettre: string; a: number; o: number; d: string }[] }[] }[];
    expect(voix.map((v) => v.nom)).toEqual(["Soprano", "Alto", "Ténor", "Basse"]);
    const lues = voix.map((v) => v.mesures.map((m) => m.notes.map((n) => n.lettre + (n.a > 0 ? "#" : "") + n.o + n.d).join(" ")));
    expect(lues[0]).toEqual(["C#5q D5q C#5q D5q", "C#5q D5q C#5q D5q"]);
    expect(lues[1]).toEqual(["F#4q F#4q F#4q F#4q", "F#4q F#4q F#4q F#4q"]);
    expect(lues[2]).toEqual(["B3q B3q B3q B3q", "B3q B3q B3q B3q"]);
    expect(lues[3]).toEqual(["C#3q C#3q C#3q C#3q", "C#3q C#3q C#3q C#3q"]);
  });
});
