// Les instruments : étendue, doigtés et son. Hauteurs en numéros MIDI ; n.m est la hauteur jouée par la guitare.
import { boucler } from "./chant.js";
import { nomNote, sonsDe } from "./musique.js";
import { audio, pincer, sortie } from "./son.js";

/* cordes : de la ligne du haut de la tablature à celle du bas. octaves : ordre de préférence, par rapport à la hauteur chantée. */
export const INSTRUMENTS = {
  guitare: { nom: "Guitare", la: "la guitare" },
  ukulele: {
    nom: "Ukulélé", la: "l’ukulélé", etendue: [60, 81], octaves: [0, 12, -12],
    cordes: [["La", 69], ["Mi", 64], ["Do", 60], ["Sol", 67]], melodie: 3,
  },
  basse: {
    nom: "Guitare basse", la: "la guitare basse", etendue: [28, 58], octaves: [-24, -12, 0, -36], sons: ["basse", 28, 64],
    cordes: [["Sol", 43], ["Ré", 38], ["La", 33], ["Mi", 28]], melodie: 4,
  },
  piano: { nom: "Piano", la: "le piano", etendue: [33, 96], octaves: [0], sons: ["piano", 33, 93], clavier: true },
  violon: {
    nom: "Violon", la: "le violon", etendue: [55, 83], octaves: [0, 12, -12, 24], sons: ["violon", 55, 91], tenu: true,
    cordes: [["Mi", 76], ["La", 69], ["Ré", 62], ["Sol", 55]], melodie: 4, doigts: ["0", "1b", "1", "2b", "2", "3", "4b", "4"],
  },
  flute: { nom: "Flûte à bec", la: "la flûte à bec", etendue: [72, 93], octaves: [12, 0, 24], sons: ["flute", 60, 96], tenu: true, trous: true },
  kora: { nom: "Kora", la: "la kora", etendue: [41, 81], octaves: [0, -12, 12] },
  balafon: { nom: "Balafon", la: "le balafon", etendue: [48, 96], octaves: [0, 12, -12], sons: ["lames", 48, 96] },
}; // prettier-ignore

/* Flûte à bec soprano, doigté baroque, à partir du do grave : pouce puis sept trous. 1 bouché, 0 ouvert, m à moitié. */
const FLUTE = [
  "11111111", "1111111m", "11111110", "111111m0", "11111100", "11111011", "11110110", "11110000", "111011m0", "11100000", "11011000",
  "11000000", "10100000", "01100000", "00100000", "00111110", "m1111100", "m1111010", "m1110100", "m1110000", "m1101000", "m1100000",
]; // prettier-ignore
export const trousDe = (m) => FLUTE[m - 72] ?? null;

/* Où jouer une hauteur sur un instrument à cordes : { corde (0 en haut), case }, ou null hors de portée. */
export function placer(id, m) {
  const { cordes, melodie, etendue } = INSTRUMENTS[id];
  if (m < etendue[0] || m > etendue[1]) return null;
  // Au ukulélé, la corde de Sol, plus aiguë que ses voisines, sert aux accords : la mélodie reste sur les trois autres.
  const corde = cordes.slice(0, melodie).findIndex(([, vide]) => vide <= m);
  return corde < 0 ? null : { corde, case: m - cordes[corde][1] };
}

/* Position d'accord au ukulélé : la plus basse qui contient toutes les notes. Cases de la corde de Sol à celle de La. */
export function accordUkulele(nom) {
  const sons = sonsDe(nom);
  if (!sons) return null;
  const pcs = [...new Set(sons.map((m) => m % 12))],
    choix = [67, 60, 64, 69].map((vide) => [...Array(8).keys()].filter((f) => pcs.includes((vide + f) % 12)));
  let mieux = null;
  for (const a of choix[0]) for (const b of choix[1]) for (const c of choix[2]) for (const d of choix[3]) {
    const cases = [a, b, c, d],
      appuis = cases.filter(Boolean),
      notes = new Set([67 + a, 60 + b, 64 + c, 69 + d].map((m) => m % 12));
    if (notes.size < pcs.length || (appuis.length && Math.max(...appuis) - Math.min(...appuis) > 3)) continue;
    const cout = cases.reduce((s, f) => s + f, 0) + Math.max(...cases) * 0.1;
    if (!mieux || cout < mieux.cout) mieux = { cout, cases, base: Math.max(...cases) > 4 ? Math.min(...appuis) : 1, barre: 0 };
  }
  return mieux;
}; // prettier-ignore

const OCTAVES = { 0: "à la hauteur écrite", 12: "une octave plus haut qu’écrit", "-12": "une octave plus bas qu’écrit", 24: "deux octaves plus haut qu’écrit", "-24": "deux octaves plus bas qu’écrit", "-36": "trois octaves plus bas qu’écrit" }; // prettier-ignore

/* Adapte une mélodie à l'instrument : choisit l'octave où le plus de notes sont jouables. */
export function monture(id, bars, octave = 0) {
  const inst = INSTRUMENTS[id],
    notes = bars.flat().filter((n) => n.m != null);
  if (id === "guitare") return { id, ...inst, decale: 0, dehors: 0, clef: "8vb", joue: (n) => n.m };
  const [bas, haut] = inst.etendue,
    base = 12 - 12 * octave,
    hors = (k) => notes.filter((n) => n.m + k < bas || n.m + k > haut).length,
    decale = inst.octaves.map((o) => base + o).reduce((a, b) => (hors(b) < hors(a) ? b : a)),
    joue = (n) => n.m + decale,
    dehors = hors(decale);
  return {
    id,
    ...inst,
    decale,
    dehors,
    joue,
    clef: { 0: "8vb", 24: "8va" }[decale],
    texte:
      `${inst.la[0].toUpperCase()}${inst.la.slice(1)} joue ${OCTAVES[decale - 12] ?? "à une autre octave"}.` +
      (dehors
        ? ` ${dehors > 1 ? `${dehors} notes sortent` : "Une note sort"} de son étendue : ${dehors > 1 ? "elles sont marquées" : "elle est marquée"} d’un tiret.`
        : "") +
      (inst.cordes ? ` Cordes de la tablature, de haut en bas : ${inst.cordes.map(([c]) => c).join(", ")}.` : "") +
      (id === "violon"
        ? " Les chiffres sont les doigts en première position : 1 index, 2 majeur, 3 annulaire, 4 auriculaire, 0 corde à vide ; b veut dire doigt reculé d’un demi-ton."
        : "") +
      (id === "flute" ? " Flûte soprano, doigté baroque : le trou du haut est celui du pouce ; plein, il est bouché, vide, il est ouvert." : "") +
      (id === "kora" || id === "balafon"
        ? " Suivez le nom des notes : tout dépend de l’accord de votre instrument, qui n’a pas toujours les dièses et les bémols."
        : ""),
    marque: (n) => {
      const p = placer(id, joue(n));
      return p && { corde: p.corde, texte: inst.doigts ? inst.doigts[p.case] : String(p.case) };
    },
    dire: (n) => {
      const nom = nomNote(n),
        m = joue(n);
      if (m < bas || m > haut) return `${nom}, hors de l’étendue de ${inst.la}`;
      if (!inst.cordes) return nom;
      const p = placer(id, m),
        corde = `corde de ${inst.cordes[p.corde][0]}`;
      if (!p.case) return `${nom}, ${corde}, à vide`;
      return `${nom}, ${corde}, ${inst.doigts ? `doigt ${inst.doigts[p.case].replace("b", " reculé")}` : `case ${p.case}`}`;
    },
  };
}

/* ---- sons ---- */
const PAS = 4,
  GAIN = { piano: 1.5, violon: 0.65, flute: 0.55, lames: 1.3, basse: 1 },
  prets = new Map();
const source = (sons, m) => Math.min(sons[2], Math.max(sons[1], sons[1] + Math.round((m - sons[1]) / PAS) * PAS));
/* Télécharge les sons nécessaires à ces hauteurs. */
export async function preparerSons(id, hauteurs, a = audio()) {
  const { sons, tenu } = INSTRUMENTS[id];
  if (!sons) return;
  await Promise.all(
    [...new Set(hauteurs.map((m) => source(sons, m)))].map(async (k) => {
      const cle = `${sons[0]}/${k}`;
      if (prets.has(cle)) return;
      const r = await fetch(`/audio/${cle}.mp3`);
      if (!r.ok) throw new Error("Son introuvable");
      const b = await a.decodeAudioData(await r.arrayBuffer());
      if (!tenu) return void prets.set(cle, { t: b });
      const { o, debut, fin } = boucler(b.getChannelData(0), b.sampleRate),
        t = a.createBuffer(1, o.length, b.sampleRate);
      t.copyToChannel(o, 0);
      prets.set(cle, { t, debut, fin });
    }),
  );
}
/* Joue une note. Rend le réglage de volume, que l'appelant peut baisser pour arrêter. */
export function sonner(id, m, t = 0, d = 0.8, v = 0.6) {
  const a = audio(),
    { sons, tenu } = INSTRUMENTS[id],
    g = a.createGain();
  t = Math.max(t, a.currentTime);
  g.connect(sortie());
  const son = sons && prets.get(`${sons[0]}/${source(sons, m)}`);
  if (!son) {
    // Cordes pincées calculées : le ukulélé s'éteint vite ; la kora est claire et laisse résonner.
    pincer(m, t, v, g);
    if (id === "kora") pincer(m + 12, t, v * 0.3, g);
    if (id === "ukulele") g.gain.setTargetAtTime(0, t + 0.25, 0.35);
    else g.gain.setTargetAtTime(0, t + d + (id === "kora" ? 0.8 : 0), id === "kora" ? 0.3 : 0.06);
    return g;
  }
  const s = a.createBufferSource(),
    env = a.createGain(),
    fin = t + d;
  s.buffer = son.t;
  s.playbackRate.value = 2 ** ((m - source(sons, m)) / 12);
  g.gain.value = v * GAIN[sons[0]];
  s.connect(env).connect(g);
  if (tenu) {
    s.loop = true;
    s.loopStart = son.debut;
    s.loopEnd = son.fin;
    const monte = Math.min(id === "violon" ? 0.08 : 0.04, d * 0.4);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(3, t + monte);
    env.gain.setTargetAtTime(0, Math.max(t + monte, fin - 0.04), 0.03);
  } else {
    env.gain.setValueAtTime(2.2, t);
    // Les lames résonnent librement ; un clavier ou une basse s'arrête quand on relâche.
    if (id !== "balafon") env.gain.setTargetAtTime(0, fin, 0.09);
  }
  s.start(t);
  s.stop(tenu ? fin + 0.4 : Math.max(fin + 0.8, t + 1.5));
  if (id === "balafon") {
    // Le grésillement des calebasses : une version saturée du même son, très douce.
    const w = a.createWaveShaper(),
      f = a.createBiquadFilter(),
      q = a.createGain();
    w.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh(((i - 128) / 128) * 14));
    f.type = "bandpass";
    f.frequency.value = 2600;
    f.Q.value = 0.7;
    q.gain.setValueAtTime(0.16, t);
    q.gain.setTargetAtTime(0, t + 0.05, 0.1);
    env.connect(w).connect(f).connect(q).connect(g);
  }
  return g;
}

/* Clavier de piano : de quoi montrer toute la mélodie, les touches à enfoncer sont remplies par allumer(). */
export function dessinerClavier(boite, m, bars) {
  boite.hidden = !m.clavier;
  boite.textContent = "";
  const l = bars.flat().filter((n) => n.m != null).map(m.joue); // prettier-ignore
  if (!m.clavier || !l.length) return;
  const bas = Math.floor(Math.min(...l) / 12) * 12,
    haut = Math.max(bas + 23, Math.ceil((Math.max(...l) + 1) / 12) * 12 - 1),
    noire = (k) => [1, 3, 6, 8, 10].includes(k % 12);
  let x = 0,
    blanches = "",
    noires = "";
  for (let k = bas; k <= haut; k++)
    if (noire(k)) noires += `<rect data-m="${k}" class="noire" x="${x - 7}" y="1" width="14" height="56" rx="2"/>`;
    else {
      blanches += `<rect data-m="${k}" class="blanche" x="${x}" y="1" width="24" height="90" rx="3"/>`;
      if (k % 12 === 0) blanches += `<text x="${x + 12}" y="84" text-anchor="middle">Do</text>`;
      x += 24;
    }
  boite.innerHTML = `<svg viewBox="-1 0 ${x + 2} 92" style="max-width:${Math.round(x * 1.5)}px" role="img" aria-label="Clavier de piano">${blanches}${noires}</svg>`;
}
export const allumer = (boite, m) => {
  for (const e of boite.querySelectorAll(".active")) e.classList.remove("active");
  if (m != null) boite.querySelector(`[data-m="${m}"]`)?.classList.add("active");
};
