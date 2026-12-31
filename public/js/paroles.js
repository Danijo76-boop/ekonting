// Paroles : posées sous les notes, syllabe par syllabe. Calcul pur, testé à part.
// Une note porte « p », la liste de ses syllabes, une par couplet. Un tiret à la fin : le mot continue sur la note suivante.

export const COUPLETS_MAX = 6;
const LONGUEUR_MAX = 30;

/* Une syllabe sans les signes réservés au format des partitions (voir musique.js). */
export const propre = (s) => s.replaceAll("/", "⁄").replace(/["|_{}[\]]/g, "").replace(/\s+/g, " ").trim().slice(0, LONGUEUR_MAX); // prettier-ignore
/* Notes qui reçoivent une syllabe : ni silence, ni suite d'une note liée. */
export function chantables(bars) {
  let avant = null;
  return bars.flat().filter((n) => {
    const suite = avant?.tie && avant.l !== "R";
    avant = n;
    return n.l !== "R" && !suite;
  });
}
export function mettre(n, c, s) {
  const p = [...(n.p ?? [])];
  while (p.length <= c) p.push("");
  p[c] = propre(s);
  while (p.length && !p.at(-1)) p.pop();
  if (p.length) n.p = p;
  else delete n.p;
}
export const nbCouplets = (bars) => Math.max(0, ...bars.flat().map((n) => n.p?.length ?? 0));

/* « Sei-gneur, prends pi-tié ! » → ["Sei-", "gneur,", "prends", "pi-", "tié !"]. « _ » : la syllabe d'avant continue. */
export function syllabes(texte) {
  const out = [];
  for (const mot of texte.replace(/[’`´]/g, "’").replace(/[–—]/g, "-").split(/\s+/)) {
    if (!mot) continue;
    // Une ponctuation seule, précédée d'une espace en français, reste avec le mot d'avant.
    if (/^[!?;:»…]+$/.test(mot) && out.length) out.push(`${out.pop()} ${mot}`);
    else if (/^-+$/.test(mot)) {
      if (out.length && !out.at(-1).endsWith("-")) out.push(out.pop() + "-");
    } else if (/^_+$/.test(mot)) out.push(...mot);
    else if (out.length && /^(\d{1,2}[.)]|«)$/.test(out.at(-1))) out.push(`${out.pop()} ${mot}`);
    else out.push(mot);
  }
  return out.flatMap((m) => {
    const r = m.match(/^((?:\d{1,2}[.)]|«) )?(.*)$/s),
      morceaux = r[2] === "_" ? ["_"] : r[2].match(/[^-]+-*|-+/g) ?? [];
    return morceaux.map((x, i) => (i ? "" : (r[1] ?? "")) + x.replace(/-+$/, "-"));
  });
}
/* Pose un texte sur les notes, une syllabe par note. Rend le nombre de syllabes en trop (positif) ou de notes sans parole (négatif). */
export function poserTexte(bars, texte, c = 0) {
  const S = syllabes(texte),
    N = chantables(bars);
  for (const n of bars.flat()) mettre(n, c, "");
  N.forEach((n, i) => mettre(n, c, S[i] && S[i] !== "_" ? S[i] : ""));
  return S.length - N.length;
}
/* L'inverse : le texte d'un couplet, une ligne pour quatre mesures. */
export function texteDe(bars, c = 0) {
  const N = new Set(chantables(bars)),
    lignes = [];
  let ligne = [],
    attente = 0,
    vu = false;
  bars.forEach((b, i) => {
    for (const n of b) {
      if (!N.has(n)) continue;
      const s = n.p?.[c];
      if (!s) attente++;
      else {
        ligne.push(..."_".repeat(attente), s);
        attente = 0;
        vu = true;
      }
    }
    if (i % 4 === 3 || i === bars.length - 1) {
      if (ligne.length) lignes.push(ligne.join(" ").replace(/- (?!_)/g, "-"));
      ligne = [];
    }
  });
  return vu ? lignes.join("\n") : "";
}
/* Décale les paroles à partir de la note « i » : +1 laisse cette note sans parole, -1 efface sa syllabe et ramène les suivantes. */
export function decaler(bars, i, sens) {
  const N = chantables(bars),
    k = N.indexOf(bars.flat()[i]);
  if (k < 0) return false;
  const p = N.slice(k).map((n) => n.p);
  if (sens > 0) {
    if (p.at(-1)?.length) return false; // la dernière syllabe n'a plus de note
    p.unshift(undefined);
  } else p.shift();
  N.slice(k).forEach((n, j) => (p[j] ? (n.p = p[j]) : delete n.p));
}
/* Recopie les paroles d'une voix sur une autre, au même moment de la mesure. */
export function copierParoles(modele, bars, duree) {
  const temps = (b) => {
    let t = 0;
    return b.map((n) => ((t += duree(n)), t - duree(n)));
  };
  const sources = new Set(chantables(modele)),
    cibles = new Set(chantables(bars));
  bars.forEach((b, i) => {
    const M = (modele[i] ?? []).filter((n) => sources.has(n)),
      tm = temps(modele[i] ?? []),
      tb = temps(b);
    for (const n of b) delete n.p;
    for (const m of M) {
      const quand = tm[modele[i].indexOf(m)],
        k = tb.findIndex((t, j) => Math.abs(t - quand) < 0.02 && cibles.has(b[j]));
      if (k >= 0 && m.p) b[k].p = [...m.p];
    }
  });
}

/* ---- couper les mots en syllabes, comme on les chante ---- */
const VOYELLES = "aeiouyàâäéèêëîïôöùûüœæ",
  GROUPES = ["bl", "br", "ch", "cl", "cr", "dr", "fl", "fr", "gl", "gn", "gr", "ph", "pl", "pr", "th", "tr", "vr", "qu", "gu", "ngu", "ñ"];
export function couperMot(mot) {
  const r = mot.match(/^([^\p{L}]*)([\p{L}’']+)(.*)$/su);
  if (!r || mot.includes("-")) return mot;
  const m = r[2],
    b = m.toLowerCase(),
    noyaux = [];
  for (let i = 0; i < b.length; i++) {
    if (!VOYELLES.includes(b[i])) continue;
    // « qu », « gu » devant une voyelle : le u ne se chante pas.
    if (b[i] === "u" && "qg".includes(b[i - 1] ?? "-") && /[’'aeiouyàâäéèêëîïôöùûü]/.test(b[i + 1] ?? "-")) continue;
    // Un y entre deux voyelles ouvre la syllabe suivante : « jo-yeux ».
    if (b[i] === "y" && VOYELLES.includes(b[i - 1] ?? "-") && VOYELLES.includes(b[i + 1] ?? "-")) continue;
    let j = i;
    while (j + 1 < b.length && VOYELLES.includes(b[j + 1])) {
      if (b[j + 1] === "y" && VOYELLES.includes(b[j + 2] ?? "-")) break;
      // Hiatus : « cré-er », « No-ël », « ha-ïr », « Di-eu » reste en une syllabe.
      if ("ëïüö".includes(b[j + 1]) || (b[j] === "é" && b[j + 1] !== "e") || (b[j] === "é" && b[j + 1] === "e" && b[j + 2] === "r")) break;
      j++;
    }
    noyaux.push([i, j]);
    i = j;
  }
  // Un e muet après une voyelle, ou « ent », « es » en fin de mot, ne change rien : seule compte la dernière voyelle.
  if (noyaux.length < 2) return mot;
  const coupes = [];
  for (let k = 0; k + 1 < noyaux.length; k++) {
    const a = noyaux[k][1] + 1,
      z = noyaux[k + 1][0];
    const entre = b.slice(a, z);
    let garde = entre.length < 2 ? 0 : entre.length - 1;
    if (entre.length >= 2 && GROUPES.includes(entre.slice(-2))) garde = entre.length - 2;
    if (/^(qu|gu)$/.test(entre)) garde = 0;
    else if (/(qu|gu)$/.test(entre)) garde = entre.length - 2;
    // La consonne élidée va avec la syllabe suivante : « au-jour-d’hui ».
    const ap = Math.max(entre.lastIndexOf("’"), entre.lastIndexOf("'"));
    if (ap >= 0) garde = Math.max(0, ap - 1);
    coupes.push(a + garde);
  }
  let out = "",
    d = 0;
  for (const c of coupes) {
    out += m.slice(d, c) + "-";
    d = c;
  }
  return r[1] + out + m.slice(d) + r[3];
}
export const couperTexte = (t) =>
  t
    .split(/(\s+)/)
    .map((x) => (/\S/.test(x) ? couperMot(x) : x))
    .join("");

/* ---- paroles lues sur la page ----
   zones : [{ rang, y0, y1, d, limite }], l'espace sous chaque portée. mots : [{ t, x0, x1, y, h }] (y : milieu). */
const ACCORD = /^(do|ré|re|mi|fa|sol|la|si|[A-G])(#|♯|b|♭)?(m|min|maj|dim|sus|aug|add)?\d{0,2}(\/[A-G][#b♯♭]?)?$|^m\d?$/i,
  // Symboles d'une police de musique, écrits comme des lettres dans certains PDF.
  SYMBOLE = /^[œŒ˙ÓrRjJwW™‰#]+$/,
  REPERE = /^(refrain|couplets?|strophe|antienne|solistes?|tous|coda|fine?|ch(œ|oe)ur|d\.?c\.?|d\.?s\.?|rall\.?|rit\.?|soprano|alto|t[ée]nor|basse|piano|orgue|[satb])[\s\d:.]*$/i;
/* Mots lus par Tesseract dans une image, replacés sur la page. Deux syllabes voisines sont parfois collées : l'écart entre les lettres les sépare. */
export function motsLus(blocs, dx, dy) {
  const out = [];
  for (const l of (blocs ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines))) {
    const mots = l.words.filter((m) => /[\p{L}\d-]/u.test(m.text)),
      poids = mots.reduce((s, m) => s + m.text.length, 0),
      sur = mots.reduce((s, m) => s + m.confidence * m.text.length, 0) / (poids || 1);
    // Une queue de note ou une liaison lue comme une lettre : le lecteur n'en est pas sûr.
    if (sur < 55) continue;
    const y = (l.bbox.y0 + l.bbox.y1) / 2 + dy,
      ecarts = mots.flatMap((m) => m.symbols.slice(1).map((s, i) => s.bbox.x0 - m.symbols[i].bbox.x1)).sort((a, b) => a - b),
      normal = Math.max(0, ecarts[ecarts.length >> 1] ?? 0),
      hauteur = l.bbox.y1 - l.bbox.y0;
    for (const m of mots) {
      if (m.confidence < 40 && sur < 80) continue;
      let a = null;
      m.symbols.forEach((s, i) => {
        const vide = i ? s.bbox.x0 - m.symbols[i - 1].bbox.x1 : 0,
          lettre = (c) => /[\p{L}]/u.test(c);
        if (!a || (vide > normal + 0.13 * hauteur && lettre(s.text) && /[\p{L},.;:]/u.test(m.symbols[i - 1].text))) out.push((a = { t: "", x0: s.bbox.x0 + dx, y, h: hauteur, lettres: [] }));
        a.t += s.text;
        a.lettres.push([s.text, s.bbox.x0 + dx, s.bbox.x1 + dx]);
        a.x1 = s.bbox.x1 + dx;
      });
    }
  }
  return out;
}
/* Rend les lignes de paroles d'une zone, de haut en bas : [{ y, mots }]. */
export function lignesDe(zone, mots) {
  const { d } = zone,
    L = [];
  for (const m of mots.filter((m) => m.y > zone.y0 + 0.4 * d && m.y < zone.y1 - 0.4 * d && m.x1 > zone.x0 && m.x0 < zone.x1 && /[\p{L}\d-]/u.test(m.t) && !SYMBOLE.test(m.t)).sort((a, b) => a.y - b.y)) {
    const l = L.find((l) => Math.abs(l.y - m.y) < 0.75 * d);
    if (l) {
      l.mots.push(m);
      l.y += (m.y - l.y) / l.mots.length;
    } else L.push({ y: m.y, mots: [m] });
  }
  const bonnes = [];
  for (const l of L.sort((a, b) => a.y - b.y)) {
    l.mots.sort((a, b) => a.x0 - b.x0);
    const lettres = l.mots.filter((m) => /\p{L}/u.test(m.t));
    // Une ligne d'accords est contre la portée suivante ; « la, la, la » est sous la sienne.
    const pres = zone.y1 - l.y < l.y - zone.y0;
    if (!lettres.length || (pres && lettres.filter((m) => ACCORD.test(m.t.replace(/[.,’‘]/g, ""))).length >= 0.7 * lettres.length) || REPERE.test(l.mots.map((m) => m.t).join(" "))) continue;
    // La première ligne est près de la portée, les couplets suivants se touchent presque.
    const avant = bonnes.at(-1);
    if (l.y - (avant?.y ?? zone.y0) > (avant ? 3.4 : 11) * d) continue;
    bonnes.push(l);
  }
  return bonnes.slice(0, COUPLETS_MAX);
}
/* Un mot lu dans une image qui passe sous plusieurs notes est fait de syllabes collées : coupe au plus grand blanc entre deux notes. */
function decoller(m, xs, d) {
  if (!m.lettres || m.t.includes("-")) return [m];
  const sous = xs.filter((x) => x > m.x0 - 0.2 * d && x < m.x1 + 0.2 * d).sort((a, b) => a - b),
    coupes = [];
  for (let k = 0; k + 1 < sous.length; k++) {
    const milieu = (sous[k] + sous[k + 1]) / 2;
    let mieux = null;
    for (let i = (coupes.at(-1) ?? 0) + 1; i < m.lettres.length; i++) {
      const [a, b] = [m.lettres[i - 1][2], m.lettres[i][1]],
        loin = Math.abs((a + b) / 2 - milieu);
      if (loin > 0.35 * (sous[k + 1] - sous[k]) || !/\p{L}/u.test(m.lettres[i][0])) continue;
      const s = b - a - 0.08 * loin;
      if (!mieux || s > mieux.s) mieux = { s, i };
    }
    if (mieux) coupes.push(mieux.i);
  }
  return [0, ...coupes].map((a, k) => {
    const l = m.lettres.slice(a, coupes[k]);
    return { ...m, t: l.map((x) => x[0]).join(""), x0: l[0][1], x1: l.at(-1)[2] };
  });
}
/* Les morceaux d'une ligne, chacun avec le milieu de sa place. */
function morceaux(ligne) {
  const out = [];
  for (const m of ligne.mots) {
    const parts = m.t.replace(/[–—=]/g, "-").replace(/_/g, "").match(/[^-]+-?|-/g) ?? [],
      l = parts.reduce((s, p) => s + p.length, 0);
    let x = m.x0;
    for (const p of parts) {
      const large = ((m.x1 - m.x0) * p.length) / l,
        a = out.at(-1);
      if (p === "-") {
        if (a && !a.t.endsWith("-")) a.t += "-";
      } else if (a && /^(\d{1,2}[.)]?|«)$/.test(a.t)) Object.assign(a, { t: `${a.t} ${p}`, x: x + large / 2, x0: x });
      else if (a && /^[!?;:».,]+$/.test(p)) a.t += (/[.,]/.test(p) ? "" : " ") + p;
      else out.push({ t: p, x: x + large / 2, x0: x });
      x += large;
    }
  }
  return out.filter((p) => /\p{L}/u.test(p.t));
}
/* Écart entre un morceau et une note, en interlignes : son milieu ou son début est sous la note. */
const ecart = (m, x, d) => Math.min(Math.abs(m.x - x), Math.abs(m.x0 + 0.5 * d - x) + 0.3 * d) / d;
/* Une vraie ligne de paroles suit les notes. Une dédicace ou un titre non. xs : place de toutes les notes du système. */
function suitLesNotes(ligne, xs, d) {
  const M = morceaux(ligne),
    bien = M.filter((m) => xs.some((x) => ecart(m, x, d) < 1.1)).length;
  return bien >= 0.65 * M.length && (M.length > 2 || M.length >= 0.3 * xs.length);
}
/* Range les morceaux sous les notes, dans l'ordre, au plus près. notes : [{ x }] chantées. Rend [note, texte]. */
export function ranger(ligne, notes, d) {
  const M = morceaux(ligne),
    n = notes.length,
    REJET = 4;
  if (!n || !M.length) return [];
  // C[i][j] : meilleur coût des i premiers morceaux sur les j premières notes.
  const C = [new Array(n + 1).fill(0)],
    choix = [];
  M.forEach((m, i) => {
    const l = [C[i][0] + REJET],
      ch = ["rejet"];
    for (let j = 1; j <= n; j++) {
      const pose = C[i][j - 1] + ecart(m, notes[j - 1].x, d),
        rejet = C[i][j] + REJET;
      let v = l[j - 1],
        c = "note";
      if (pose < v) [v, c] = [pose, "pose"];
      if (rejet < v) [v, c] = [rejet, "rejet"];
      l.push(v);
      ch.push(c);
    }
    C.push(l);
    choix.push(ch);
  });
  const out = [];
  for (let i = M.length, j = n; i > 0; ) {
    const c = choix[i - 1][j];
    if (c === "pose") out.unshift([notes[--j], M[--i].t]);
    else if (c === "rejet") i--;
    else j--;
  }
  return out;
}
/* Met les paroles lues sur les notes de toutes les voix. voix : [{ mesures: [{ page, systeme, rang, notes }] }].
   zones : [{ page, systeme, rang, …, mots }]. Rend le nombre de syllabes posées. */
export function poserLues(voix, zones) {
  const lues = zones.map(({ mots, ...z }) => {
    const xs = [];
    for (const v of voix) for (const m of v.mesures) if (m.page === z.page && m.systeme === z.systeme) for (const n of m.notes) if (!n.silence && !xs.some((x) => Math.abs(x - n.x) < z.d)) xs.push(n.x);
    return { ...z, lignes: lignesDe(z, mots.flatMap((m) => decoller(m, xs, z.d))).filter((l) => suitLesNotes(l, xs, z.d)) };
  });
  // Sous la dernière portée d'une page viennent aussi les dédicaces : on ne s'y fie que si les paroles sont d'habitude à cette place.
  const habituelle = (z) => {
    const freres = lues.filter((q) => q.rang === z.rang && !(q.page === z.page && q.systeme === z.systeme)),
      derniere = !lues.some((q) => q.page === z.page && q.systeme > z.systeme);
    return !derniere || !freres.length || freres.filter((q) => q.lignes.length).length > freres.length / 2;
  };
  let total = 0;
  for (const v of voix) {
    const groupes = new Map();
    for (const m of v.mesures) {
      const k = `${m.page}.${m.systeme}`;
      if (!groupes.has(k)) groupes.set(k, []);
      groupes.get(k).push(m);
    }
    let lie = false;
    for (const g of groupes.values()) {
      const { page, systeme, rang } = g[0],
        Z = lues.filter((z) => z.page === page && z.systeme === systeme && z.lignes.length),
        // Sous sa propre portée d'abord, sinon celles du dessus, sinon n'importe où dans le système.
        z = Z.find((z) => z.rang === rang && (Z.length === 1 || habituelle(z))) ?? Z.filter((z) => z.rang < rang).at(-1) ?? Z[0],
        notes = [];
      for (const n of g.flatMap((m) => m.notes)) {
        delete n.p;
        if (!n.silence && !lie) notes.push(n);
        lie = !n.silence && !!n.lie;
      }
      z?.lignes.forEach((l, c) => {
        for (const [n, t] of ranger(l, notes, z.d)) {
          mettre(n, c, t);
          total++;
        }
      });
    }
  }
  return total;
}
