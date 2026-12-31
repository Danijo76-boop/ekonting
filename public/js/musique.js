// Règles musicales partagées : format des morceaux, tablature, accords, capodastre, MusicXML. Calcul pur, testé à part.
import { COUPLETS_MAX, mettre } from "./paroles.js";

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const CORDES = [40, 45, 50, 55, 59, 64],
  DUREES = { w: 4, h: 2, q: 1, e: 0.5, s: 0.25 },
  CASE_MAX = 15,
  GRAVE = CORDES[0],
  AIGU = CORDES[5] + CASE_MAX;
/* Tonalités majeures, de sept bémols à sept dièses, et leurs relatives mineures. */
const MAJEURES = ["Cb", "Gb", "Db", "Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E", "B", "F#", "C#"],
  MINEURES = ["Abm", "Ebm", "Bbm", "Fm", "Cm", "Gm", "Dm", "Am", "Em", "Bm", "F#m", "C#m", "G#m", "D#m", "A#m"];
export const TONALITES = [...MAJEURES, ...MINEURES];
export const armureDe = (t) => (t.endsWith("m") ? MINEURES : MAJEURES).indexOf(t) - 7;
export const tonaliteDe = (armure, mineur) => (mineur ? MINEURES : MAJEURES)[armure + 7];
export const MESURES = ["2/4", "3/4", "4/4", "6/8", "libre"];
export const tempsDe = (m) => (m === "libre" ? 0 : (([a, b]) => (a * 4) / b)(m.split("/").map(Number)));

/* ---- format écrit : « [Accord]NoteOctaveDurée », notes séparées par un espace, mesures par | ---- 
   Durée : w h q e s, puis « . » pointée, « t » triolet, « ~ » liée à la suivante. R = silence. {Refrain} = repère de partie.
   À la fin, "Sei-" = la syllabe chantée ; un / sépare les couplets, un _ remplace l'espace (voir paroles.js).
   La hauteur est celle qu'on lit sur la portée ; la guitare sonne une octave plus bas. */
const NOTE = /^(?:\{([^}]{1,30})\})?(?:\[([^\]]{1,10})\])?([A-GR])([#b]?)(\d?)([whqes])(\.?)(t?)(~?)(?:@([0-5])\.(\d{1,2}))?(?:"([^"|\s]{1,200})")?$/;
export const duree = (n) => DUREES[n.d] * (n.dot ? 1.5 : 1) * (n.tri ? 2 / 3 : 1);
export function calculer(n) {
  n.b = duree(n);
  delete n.key;
  delete n.m;
  delete n.s;
  delete n.f;
  if (n.l === "R") return n;
  n.key = n.l.toLowerCase() + n.a + "/" + n.o;
  n.m = PC[n.l] + (n.a === "#" ? 1 : n.a === "b" ? -1 : 0) + 12 * n.o;
  if (n.force) [n.s, n.f] = n.force;
  else {
    n.s = Math.max(0, CORDES.findLastIndex((q) => q <= n.m));
    n.f = n.m - CORDES[n.s];
  }
  return n;
}
export const lire = (t) =>
  t.split("|").map((b) =>
    b
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((x) => {
        const r = x.match(NOTE);
        if (!r) throw new Error(`Note illisible : ${x}`);
        const [, partie, c, l, a, o, d, dot, tri, tie, s, f, p] = r;
        return calculer({ ...(p && { p: p.split("/").map((x) => x.replaceAll("_", " ")) }), partie: partie?.replaceAll("_", " "), c, l, a, o: +o, d, dot: !!dot, tri: !!tri, tie: !!tie, force: s ? [+s, +f] : null });
      }),
  );
export const ecrire = (bars) =>
  bars
    .map((b) =>
      b
        .map(
          (n) =>
            (n.partie ? `{${n.partie.replaceAll(" ", "_")}}` : "") +
            (n.c ? `[${n.c}]` : "") +
            n.l +
            (n.l === "R" ? "" : n.a + n.o) +
            n.d +
            (n.dot ? "." : "") +
            (n.tri ? "t" : "") +
            (n.tie ? "~" : "") +
            (n.force && n.l !== "R" ? `@${n.force.join(".")}` : "") +
            (n.p?.length && n.l !== "R" ? `"${n.p.join("/").replaceAll(" ", "_")}"` : ""),
        )
        .join(" "),
    )
    .join(" | ");
export const totalDe = (b) => b.reduce((s, n) => s + duree(n), 0);
/* Mesures qui ne tombent pas juste. La première (levée) et celles qui précèdent ou suivent une levée peuvent être courtes. */
export function mesuresFausses(bars, mesure) {
  const T = tempsDe(mesure),
    faux = new Set();
  if (!T) return faux;
  bars.forEach((b, i) => {
    const t = totalDe(b);
    if (Math.abs(t - T) < 0.02) return;
    if (t < T && (i === 0 || b[0]?.partie || Math.abs(t + totalDe(bars[i + 1] ?? []) - T) < 0.02 || Math.abs(t + totalDe(bars[i - 1] ?? []) - T) < 0.02)) return;
    if (t < T && (i === bars.length - 1 || bars[i + 1]?.[0]?.partie)) return;
    faux.add(i);
  });
  return faux;
}

/* ---- hauteurs ---- */
const FRANCAIS = { C: "Do", D: "Ré", E: "Mi", F: "Fa", G: "Sol", A: "La", B: "Si" };
export const nomNote = (n) => FRANCAIS[n.l] + (n.a === "#" ? "♯" : n.a === "b" ? "♭" : "");
const DIESES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"],
  BEMOLS = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
export const nommer = (pc, armure) => (armure < 0 ? BEMOLS : DIESES)[((pc % 12) + 12) % 12];
/* Change la hauteur d'une note de n demi-tons. */
export function monter(n, demi, armure) {
  if (n.l === "R") return n;
  const m = n.m + demi;
  if (m < GRAVE || m > AIGU) return n;
  const nom = nommer(m, armure);
  Object.assign(n, { l: nom[0], a: nom[1] || "", o: Math.floor(m / 12), force: null });
  return calculer(n);
}
const racine = (c) => PC[c[0]] + (c[1] === "#" ? 1 : c[1] === "b" ? -1 : 0);
export function decouper(c) {
  const r = c.match(/^([A-G])([#b]?)(maj7|m7b5|m7|dim|sus4|sus2|m|7|6)?(?:\/([A-G][#b]?))?$/);
  return r && { pc: racine(r[1] + r[2]), type: r[3] || "", basse: r[4] };
}
const decaler = (c, demi, armure) => {
  const d = decouper(c);
  return d ? nommer(d.pc + demi, armure) + d.type + (d.basse ? "/" + nommer(racine(d.basse) + demi, armure) : "") : c;
};
export function transposer(bars, tonalite, demi) {
  const mineur = tonalite.endsWith("m"),
    pc = (((racine(tonalite) + demi) % 12) + 12) % 12,
    nouvelle = (mineur ? MINEURES : MAJEURES).filter((t) => racine(t + "") % 12 === pc % 12 || (racine(t) + 12) % 12 === pc).sort((a, b) => Math.abs(armureDe(a)) - Math.abs(armureDe(b)))[0],
    armure = armureDe(nouvelle);
  for (const n of bars.flat()) {
    monter(n, demi, armure);
    if (n.c) n.c = decaler(n.c, demi, armure);
  }
  return nouvelle;
}

/* ---- positions d'accords ---- */
const OUVERTS = {
  C: "x32010", A: "x02220", G: "320003", E: "022100", D: "xx0232", Am: "x02210", Em: "022000", Dm: "xx0231", E7: "020100", A7: "x02020",
  D7: "xx0212", G7: "320001", C7: "x32310", B7: "x21202", Am7: "x02010", Em7: "020000", Dm7: "xx0211", Cmaj7: "x32000", Fmaj7: "xx3210",
  Gmaj7: "320002", Dmaj7: "xx0222", Amaj7: "x02120", Dsus4: "xx0233", Asus4: "x02230", Esus4: "022200", Dsus2: "xx0230", Asus2: "x02200",
}; // prettier-ignore
const MOULES = {
  "": ["022100", "x02220"], m: ["022000", "x02210"], 7: ["020100", "x02020"], m7: ["020000", "x02010"], maj7: ["021100", "x02120"],
  sus4: ["022200", "x02230"], sus2: [null, "x02200"], 6: ["022120", "x02222"], dim: [null, "x0121x"], m7b5: [null, "x0101x"],
}; // prettier-ignore
/* { cases: [grave … aigu] (-1 = ne pas jouer), base: première case dessinée, barre } */
export function position(nom) {
  const d = decouper(nom);
  if (!d) return null;
  const plat = DIESES[(d.pc + 12) % 12] + d.type,
    ouvert = OUVERTS[plat];
  const lire = (s) => [...s].map((x) => (x === "x" ? -1 : +x));
  if (ouvert) return { cases: lire(ouvert), base: 1, barre: 0 };
  const [E, A] = MOULES[d.type],
    fE = E ? (d.pc - 4 + 12) % 12 || 12 : 99,
    fA = (d.pc - 9 + 12) % 12 || 12,
    [moule, f] = fE <= fA ? [E, fE] : [A, fA];
  return { cases: lire(moule).map((x) => (x < 0 ? x : x + f)), base: f + 3 > 4 ? f : 1, barre: f };
}
export const sonsDe = (nom) => position(nom)?.cases.map((f, i) => (f < 0 ? null : CORDES[i] + f)).filter((x) => x !== null) ?? null;
export const accordsDe = (bars) => [...new Set(bars.flat().map((n) => n.c).filter(Boolean))];
/* Capodastre qui remplace le plus de barrés par des positions ouvertes. */
export function capodastre(accords, armure) {
  let mieux = null;
  for (let k = 0; k <= 7; k++) {
    const jeu = accords.map((c) => decaler(c, -k, armure)),
      cout = jeu.reduce((s, c) => s + (position(c)?.barre ? 1 : 0), 0) + k * 0.12;
    if (!mieux || cout < mieux.cout) mieux = { cout, case: k, jeu };
  }
  const barres = accords.filter((c) => position(c)?.barre).length;
  return mieux.case && mieux.jeu.filter((c) => position(c)?.barre).length < barres ? mieux : null;
}

/* ---- recherche des accords ---- 
   voix : une liste par mesure de { t, d, m } (toutes les notes entendues). Sans autres voix, la mélodie seule sert de guide
   et l'on choisit parmi les accords de la tonalité. */
const TRIADES = { "": [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], dim: [0, 3, 6] };
export function trouverAccords(bars, voix, tonalite, mesure) {
  const armure = armureDe(tonalite),
    mineur = tonalite.endsWith("m"),
    tonique = racine(tonalite),
    gamme = mineur ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11],
    famille = mineur ? { "0m": 0.5, "5m": 0.25, "7": 0.3, "7m": 0.1, "8": 0.2, "3": 0.2, 10: 0.2 } : { 0: 0.5, 5: 0.3, 7: 0.35, "9m": 0.3, "2m": 0.12, "4m": 0.02 };
  const noter = (notes, seule, bord) => {
    const poids = new Array(12).fill(0);
    let tot = 0,
      grave = null;
    for (const n of notes) {
      poids[((n.m % 12) + 12) % 12] += n.p;
      tot += n.p;
      if (!grave || n.m < grave.m) grave = n;
    }
    if (!tot) return null;
    let mieux = null;
    for (let r = 0; r < 12; r++)
      for (const [type, deg] of Object.entries(TRIADES)) {
        const cle = ((r - tonique + 12) % 12) + type,
          dedans = deg.map((q) => poids[(r + q) % 12]),
          diatonique = deg.every((q) => gamme.includes((r + q - tonique + 24) % 12));
        if (seule && !(cle in famille)) continue;
        if (type === "7" && !dedans[3]) continue;
        let s = dedans.reduce((a, b) => a + b, 0) / tot;
        if (!seule) {
          if (!dedans[1]) s -= 0.3;
          if (!dedans[0]) s -= 0.25;
          if (((grave.m % 12) + 12) % 12 === r) s += 0.22;
          if (type === "7") s -= 0.12;
          if (type === "dim") s -= 0.15;
          if (diatonique) s += 0.08;
        } else s += famille[cle] * (bord && cle === (mineur ? "0m" : "0") ? 1.4 : 0.8);
        if (!mieux || s > mieux.s + 1e-6) mieux = { s, nom: nommer(r, armure) + type, r, type };
      }
    return mieux;
  };
  let avant = null;
  bars.forEach((b, i) => {
    const total = totalDe(b),
      seule = !voix?.[i] || new Set(voix[i].map((v) => v.m)).size < 3,
      notes = seule ? melodieDe(b) : voix[i],
      pas = mesure === "6/8" ? 1.5 : seule && mesure !== "libre" ? (total > 3.5 ? 2 : total) : seule ? 4 : 1;
    b.forEach((n) => delete n.c);
    const morceau = (t0, t1) =>
      notes
        .map((n) => ({ m: n.m, p: Math.min(n.t + n.d, t1) - Math.max(n.t, t0) }))
        .filter((n) => n.p > 0.02);
    const parties = [];
    for (let t = 0; t < total - 0.02; t += pas) parties.push({ t, a: noter(morceau(t, Math.min(total, t + pas)), seule, i === 0 || i === bars.length - 1), n: morceau(t, Math.min(total, t + pas)) });
    // Un seul accord pour la mesure quand il explique presque aussi bien les notes que plusieurs.
    const entier = noter(morceau(0, total), seule, i === 0 || i === bars.length - 1),
      detail = parties.filter((p) => p.a);
    const moyenne = detail.reduce((s, p) => s + p.a.s, 0) / (detail.length || 1);
    const choix = entier && (seule ? entier.s > moyenne - 0.12 : entier.s > moyenne - 0.09) ? [{ t: 0, a: entier }] : parties;
    let t = 0;
    const debuts = b.map((n) => ((t += duree(n)), t - duree(n)));
    for (const { t: quand, a } of choix) {
      if (!a || a.nom === avant) continue;
      let k = debuts.findIndex((q) => q >= quand - 0.02);
      if (k < 0) continue;
      while (k < b.length - 1 && b[k].l === "R") k++;
      if (b[k].c) continue;
      b[k].c = a.nom;
      avant = a.nom;
    }
  });
  return bars;
}
function melodieDe(b) {
  let t = 0;
  return b.flatMap((n) => {
    const e = { t, d: duree(n), m: n.m };
    t += e.d;
    return n.l === "R" ? [] : [e];
  });
}
/* Hauteur réellement chantée d'une note, quand la voix a été montée de « octave » octaves pour tenir sur le manche. */
export const chantee = (n, octave = 0) => n.m + 12 - 12 * octave;
/* Toutes les voix d'une partition, mesure par mesure, au format attendu par trouverAccords. */
export const ensemble = (voix) =>
  voix[0].bars.map((_, i) => voix.flatMap((v) => (v.bars[i] ? melodieDe(v.bars[i]).map((e) => ({ ...e, m: chantee(e, v.octave) })) : [])));
/* Pour chaque mesure : les voix qui chantent, réunies quand elles ont la même mélodie (à l'octave près), et celles qui se taisent. */
export function quiChante(voix) {
  const ligne = (v, i) => {
    const suite = [];
    let t = 0,
      tenue = false;
    for (const n of v.bars[i] ?? []) {
      const m = n.l === "R" ? null : chantee(n, v.octave || 0),
        avant = suite.at(-1);
      if (m !== null && tenue && avant?.[2] === m) avant[1] += duree(n);
      else if (m !== null) suite.push([t, duree(n), m]);
      tenue = !!n.tie;
      t += duree(n);
    }
    return suite;
  };
  const pareil = (a, b) => a.length === b.length && (b[0][2] - a[0][2]) % 12 === 0 && a.every((n, k) => Math.abs(n[0] - b[k][0]) < 0.02 && Math.abs(n[1] - b[k][1]) < 0.02 && b[k][2] - n[2] === b[0][2] - a[0][2]);
  return Array.from({ length: Math.max(0, ...voix.map((v) => v.bars.length)) }, (_, i) => {
    const lignes = voix.map((v) => ligne(v, i)),
      groupes = [],
      muettes = [];
    lignes.forEach((l, k) => {
      if (!l.length) return muettes.push(k);
      const g = groupes.find((q) => pareil(lignes[q[0]], l));
      if (g) g.push(k);
      else groupes.push([k]);
    });
    return { groupes, muettes };
  });
}
/* Une lettre par voix ; un numéro si deux voix ont la même initiale. */
export function sigles(noms) {
  const lettres = noms.map((n) => (n || "?")[0].toUpperCase());
  return new Set(lettres).size === lettres.length ? lettres : noms.map((_, i) => String(i + 1));
}
/* Recopie les accords d'une voix sur une autre, au même moment de la mesure. */
export function copierAccords(modele, bars) {
  bars.forEach((b, i) => {
    let t = 0;
    const debuts = b.map((n) => ((t += duree(n)), delete n.c, t - duree(n)));
    t = 0;
    for (const n of modele[i] ?? []) {
      if (n.c) {
        const quand = t; // prettier-ignore
        const k = debuts.findIndex((q, j) => q >= quand - 0.02 && b[j].l !== "R");
        if (k >= 0 && !b[k].c) b[k].c = n.c;
      }
      t += duree(n);
    }
  });
}
/* Majeur ou mineur : la dernière note, ou la dernière basse, tranche. */
export function devinerTonalite(bars, voix, armure) {
  const dernier = voix?.findLast((v) => v?.length),
    basse = dernier?.length > 2 ? Math.min(...dernier.filter((n) => n.t + n.d >= Math.max(...dernier.map((q) => q.t + q.d)) - 0.3).map((n) => n.m)) : null,
    fin = basse ?? bars.flat().findLast((n) => n.l !== "R")?.m ?? 0,
    mineure = tonaliteDe(armure, true);
  return ((fin % 12) + 12) % 12 === (racine(mineure) + 12) % 12 ? mineure : tonaliteDe(armure, false);
}
/* Mesure la plus fréquente. */
export function devinerMesure(bars) {
  const n = new Map();
  for (const b of bars) {
    const t = Math.round(totalDe(b) * 100) / 100;
    if (t) n.set(t, (n.get(t) || 0) + 1);
  }
  const [[t, nb] = [4, 0]] = [...n].sort((a, b) => b[1] - a[1]);
  if (nb < Math.max(1, bars.length * 0.35)) return "libre";
  if (t === 3) {
    const pointees = bars.filter((b) => {
      let s = 0;
      return totalDe(b) === 3 && b.some((q) => ((s += duree(q)), Math.abs(s - 1.5) < 0.01)) && !b.some((q, i) => i === 0 && duree(q) === 1);
    }).length;
    return pointees > nb * 0.55 ? "6/8" : "3/4";
  }
  return { 2: "2/4", 4: "4/4" }[t] ?? "libre";
}
/* Une voix d'homme montée d'une octave sur la portée de guitare sonne à la hauteur où elle est chantée. */
const vise = (nom) => (/^(ténor|basse|hommes|baryton)/i.test(nom || "") ? 1 : 0);
/* Ramène la mélodie dans les notes de la guitare, par octaves entières. voulu : octaves à ajouter si le manche le permet. */
export function ramener(bars, voulu = 0) {
  const m = bars.flat().filter((n) => n.l !== "R").map((n) => n.m); // prettier-ignore
  if (!m.length) return 0;
  const [a, b] = [Math.min(...m), Math.max(...m)],
    k = voulu && a + 12 * voulu >= GRAVE && b + 12 * voulu <= AIGU ? voulu : a < GRAVE ? Math.ceil((GRAVE - a) / 12) : b > AIGU ? -Math.ceil((b - AIGU) / 12) : 0;
  if (k)
    for (const n of bars.flat()) {
      n.o += k;
      calculer(n);
    }
  // Une note reste hors du manche : elle est ramenée seule.
  for (const n of bars.flat())
    while (n.l !== "R" && (n.m < GRAVE || n.m > AIGU)) {
      n.o += n.m < GRAVE ? 1 : -1;
      calculer(n);
    }
  return k;
}

/* ---- depuis la lecture d'une image (public/js/lecture.js) ---- */
const enNotes = (mesures) =>
  mesures.map((x) =>
    x.notes.map((n) =>
      calculer(
        n.silence
          ? { l: "R", a: "", o: 0, d: n.d, dot: !!n.point }
          : { l: n.lettre, a: n.a > 0 ? "#" : n.a < 0 ? "b" : "", o: n.o, d: n.d, dot: !!n.point, tri: !!n.triolet, tie: !!n.lie, ...(n.p && { p: n.p }) },
      ),
    ),
  );
export const depuisLecture = (mesures) => {
  const { voix, ...r } = depuisVoix([{ nom: "", mesures }]);
  return { ...r, bars: voix[0].bars };
};
/* lues : [{ nom, mesures }], une entrée par voix. */
export function depuisVoix(lues) {
  const mesures = lues[0].mesures,
    bars = enNotes(mesures),
    voix = mesures.map((x) => x.voix);
  const armures = {};
  for (const x of mesures) armures[x.armure] = (armures[x.armure] || 0) + 1;
  const armure = +(Object.entries(armures).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0);
  const mesure = devinerMesure(bars),
    tonalite = devinerTonalite(bars, voix, armure);
  const V = lues.map((v, i) => {
    const b = i ? enNotes(v.mesures) : bars;
    const octave = ramener(b, vise(v.nom));
    trouverAccords(b, voix, tonalite, mesure);
    return { nom: v.nom, bars: b, octave };
  });
  return { voix: V, tonalite, mesure };
}

/* ---- MusicXML : doc est un document XML déjà analysé ---- */
const TYPES = { whole: "w", half: "h", quarter: "q", eighth: "e", "16th": "s" },
  SORTES = { major: "", minor: "m", dominant: "7", "minor-seventh": "m7", "major-seventh": "maj7", diminished: "dim", "suspended-fourth": "sus4", "suspended-second": "sus2", "half-diminished": "m7b5", "major-sixth": "6" }; // prettier-ignore
/* numero : voix lue dans la portée. grave : note du bas des accords. complet : garde les mesures vides, pour aligner les voix. */
export function depuisMusicXML(doc, rang = 0, { numero = null, grave = false, complet = false, nom = "" } = {}) {
  const parts = [...doc.querySelectorAll("part")];
  if (!parts.length) throw new Error("Ce fichier ne contient pas de partition.");
  const txt = (e, s) => e.querySelector(s)?.textContent.trim(),
    portees = parts.flatMap((p) => Array.from({ length: +(txt(p, "attributes staves") || 1) }, (_, i) => [p, i + 1])),
    [part, portee] = portees[Math.min(rang, portees.length - 1)];
  let armure = 0,
    mineur = null,
    mesure = null,
    tempo = null,
    ignorees = 0;
  const bars = [],
    voix = [];
  for (const [i, me] of [...part.querySelectorAll(":scope > measure")].entries()) {
    if (txt(me, "key fifths") && !i) {
      armure = +txt(me, "key fifths");
      mineur = txt(me, "key mode") ? txt(me, "key mode") === "minor" : null;
    }
    if (txt(me, "time beats") && !mesure) mesure = txt(me, "time beats") + "/" + txt(me, "time beat-type");
    tempo ??= +me.querySelector("sound[tempo]")?.getAttribute("tempo") || null;
    const b = [];
    let accord = null,
      premiere = numero;
    for (const e of me.children) {
      if (e.tagName === "harmony") {
        const s = txt(e, "root-step"),
          alt = +(txt(e, "root-alter") || 0),
          sorte = SORTES[txt(e, "kind")] ?? "";
        if (s) accord = s + (alt > 0 ? "#" : alt < 0 ? "b" : "") + sorte;
      }
      if (e.tagName !== "note" || e.querySelector("grace") || +(txt(e, "staff") || 1) !== portee) continue;
      premiere ??= txt(e, "voice") || "1";
      if ((txt(e, "voice") || "1") !== premiere) continue;
      const alt = +(txt(e, "pitch alter") || 0),
        n = { l: txt(e, "pitch step") || "R", a: alt > 0 ? "#" : alt < 0 ? "b" : "", o: +(txt(e, "pitch octave") || 0) };
      if (Math.abs(alt) > 1) ignorees++;
      if (e.querySelector("chord")) {
        const p = b.at(-1);
        if (p && n.l !== "R" && calculer({ ...n, d: "q" }).m > p.m !== grave) calculer(Object.assign(p, n));
        continue;
      }
      const type = TYPES[txt(e, "type")];
      if (!type && n.l !== "R") ignorees++;
      n.d = type || "w";
      n.dot = !!e.querySelector("dot");
      n.tri = txt(e, "time-modification actual-notes") === "3";
      n.tie = !!e.querySelector('tie[type="start"]');
      if (n.l === "R" && e.querySelector('rest[measure="yes"]')) Object.assign(n, { 2: { d: "h" }, 3: { d: "h", dot: true }, 4: { d: "w" } }[mesure ? tempsDe(mesure) : 4]);
      // Paroles : un numéro par couplet ; « begin » et « middle » veulent dire que le mot continue.
      if (n.l !== "R")
        for (const l of [...e.querySelectorAll("lyric")]) {
          const c = Math.max(1, parseInt(l.getAttribute("number")) || 1) - 1,
            t = [...l.querySelectorAll("text")].map((x) => x.textContent.trim()).join(" ");
          if (t && c < COUPLETS_MAX) mettre(n, c, t + (/begin|middle/.test(txt(l, "syllabic") ?? "") ? "-" : ""));
        }
      if (accord) n.c = accord;
      accord = null;
      b.push(calculer(n));
    }
    if (!b.length && complet) b.push(calculer({ l: "R", a: "", o: 0, ...({ 2: { d: "h" }, 3: { d: "h", dot: true } }[mesure ? tempsDe(mesure) : 4] ?? { d: "w" }) }));
    if (b.length) bars.push(b);
  }
  if (!bars.length) throw new Error("Aucune note trouvée dans cette portée.");
  if (!MESURES.includes(mesure)) mesure = devinerMesure(bars);
  const tonalite = mineur === null ? devinerTonalite(bars, null, armure) : tonaliteDe(armure, mineur);
  const octave = ramener(bars, vise(nom));
  if (!accordsDe(bars).length) trouverAccords(bars, voix, tonalite, mesure);
  return { bars, octave, tonalite, mesure, tempo, titre: txt(doc, "work-title") || txt(doc, "movement-title"), portees: portees.length, ignorees };
}
/* Toutes les voix d'un MusicXML : null quand il n'y en a qu'une, ou trop pour un chœur. */
export function voixMusicXML(doc) {
  const V = [];
  let rang = 0;
  for (const p of doc.querySelectorAll("part")) {
    const nom = [...doc.querySelectorAll("score-part")].find((q) => q.id === p.id)?.querySelector("part-name")?.textContent.trim();
    const total = +(p.querySelector("attributes staves")?.textContent || 1);
    for (let k = 1; k <= total; k++, rang++) {
      const N = [...p.querySelectorAll("note")].filter((e) => e.querySelector("pitch") && !e.querySelector("grace") && +(e.querySelector("staff")?.textContent || 1) === k),
        numeros = [...new Set(N.map((e) => e.querySelector("voice")?.textContent.trim() || "1"))].sort((a, b) => a - b),
        accords = N.filter((e) => e.querySelector("chord")).length;
      if (!N.length) continue;
      if (numeros.length > 1) numeros.slice(0, 2).forEach((numero) => V.push({ rang, numero, nom: "" }));
      else if (accords > (N.length - accords) * 0.4) V.push({ rang, numero: numeros[0], nom: "" }, { rang, numero: numeros[0], grave: true, nom: "" });
      else V.push({ rang, numero: numeros[0], nom });
    }
  }
  if (V.length < 2 || V.length > 8) return null;
  const choeur = ["Soprano", "Alto", "Ténor", "Basse"];
  let commun = null;
  const voix = V.map(({ rang, numero, grave, nom }, i) => {
    const affiche = V.length === 4 ? choeur[i] : (nom || `Voix ${i + 1}`).slice(0, 40),
      r = depuisMusicXML(doc, rang, { numero, grave, complet: true, nom: affiche });
    commun ??= r;
    return { nom: affiche, bars: r.bars, octave: r.octave };
  });
  if (!doc.querySelector("harmony")) trouverAccords(voix[0].bars, ensemble(voix), commun.tonalite, commun.mesure);
  for (const v of voix.slice(1)) copierAccords(voix[0].bars, v.bars);
  return { ...commun, voix };
}
/* .mxl : archive ZIP qui contient le MusicXML. */
export async function ouvrirMxl(octets) {
  const v = new DataView(octets.buffer, octets.byteOffset, octets.byteLength);
  let fin = octets.length - 22;
  while (fin >= 0 && v.getUint32(fin, true) !== 0x06054b50) fin--;
  if (fin < 0) throw new Error("Archive illisible.");
  let p = v.getUint32(fin + 16, true);
  for (let i = v.getUint16(fin + 10, true); i--; ) {
    const nom = new TextDecoder().decode(octets.subarray(p + 46, p + 46 + v.getUint16(p + 28, true)));
    if (/\.(xml|musicxml)$/i.test(nom) && !nom.startsWith("META-INF")) {
      const l = v.getUint32(p + 42, true),
        debut = l + 30 + v.getUint16(l + 26, true) + v.getUint16(l + 28, true),
        brut = octets.subarray(debut, debut + v.getUint32(p + 20, true));
      if (!v.getUint16(p + 10, true)) return new TextDecoder().decode(brut);
      return new Response(new Blob([brut]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
    }
    p += 46 + v.getUint16(p + 28, true) + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  throw new Error("Aucune partition dans cette archive.");
}
