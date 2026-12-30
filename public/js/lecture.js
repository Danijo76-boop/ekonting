// Lecture d'une page de partition : trouve les portées, les notes, leur durée et les altérations sur une image en niveaux de gris.
// Calcul pur, sans affichage ni réseau : le même code tourne dans le navigateur et dans les tests.

const mediane = (t) => [...t].sort((a, b) => a - b)[t.length >> 1];

// Noir et blanc selon la clarté autour de chaque point : supporte une photo mal éclairée.
function noircir({ data, w, h }) {
  const S = new Float64Array((w + 1) * (h + 1)),
    r = Math.max(12, Math.round(w / 45)),
    B = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    let l = 0;
    for (let x = 0; x < w; x++) {
      l += data[y * w + x];
      S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + l;
    }
  }
  for (let y = 0; y < h; y++) {
    const a = Math.max(0, y - r),
      b = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const c = Math.max(0, x - r),
        d = Math.min(w, x + r + 1),
        m = (S[b * (w + 1) + d] - S[a * (w + 1) + d] - S[b * (w + 1) + c] + S[a * (w + 1) + c]) / ((b - a) * (d - c));
      B[y * w + x] = data[y * w + x] < m * 0.78 ? 1 : 0;
    }
  }
  return B;
}

// Épaisseur des lignes et écart entre deux lignes, d'après les longueurs verticales les plus fréquentes.
function echelle(B, w, h) {
  const n = new Map(),
    pas = Math.max(1, w >> 10);
  for (let x = 0; x < w; x += pas) {
    let y = 0,
      avant = 0;
    while (y < h) {
      let b = y;
      while (b < h && B[b * w + x]) b++;
      const noir = b - y;
      let c = b;
      while (c < h && !B[c * w + x]) c++;
      if (noir && avant && noir < 12 && c - b > 4 && c - b < 70) {
        const k = noir * 1000 + (c - b);
        n.set(k, (n.get(k) || 0) + 1);
      }
      avant = 1;
      y = Math.max(c, y + 1);
    }
  }
  let top = 0,
    cle = 0;
  const note = (k) => [-1001, -1000, -999, -1, 0, 1, 999, 1000, 1001].reduce((s, q) => s + (n.get(k + q) || 0), 0);
  for (const k of n.keys()) {
    const v = note(k);
    if (v > top) [top, cle] = [v, k];
  }
  // L'écart moyen n'est pas un nombre entier de points : moyenne des valeurs voisines.
  let s = 0,
    t = 0;
  for (const q of [-1001, -1000, -999, -1, 0, 1, 999, 1000, 1001]) {
    const v = n.get(cle + q) || 0;
    t += v;
    s += v * (Math.floor((cle + q) / 1000) + ((cle + q) % 1000));
  }
  return { ep: Math.floor(cle / 1000), d: t ? s / t : 0 };
}

function portees(B, w, h, ep, d) {
  const max = Math.ceil(ep * 1.7 + 1),
    M = new Uint8Array(w * h);
  for (let x = 0; x < w; x++)
    for (let y = 0; y < h; ) {
      if (!B[y * w + x]) {
        y++;
        continue;
      }
      let b = y;
      while (b < h && B[b * w + x]) b++;
      if (b - y <= max) for (let k = y; k < b; k++) M[k * w + x] = 1;
      y = b;
    }
  const L = Math.round(d * 2),
    nb = Math.floor(w / L),
    pistes = [];
  for (let c = 0; c < nb; c++) {
    const P = new Float32Array(h);
    for (let y = 0; y < h; y++) {
      let s = 0;
      for (let x = c * L; x < (c + 1) * L; x++) s += M[y * w + x] || (y && M[(y - 1) * w + x]) || (y + 1 < h && M[(y + 1) * w + x]) ? 1 : 0;
      P[y] = s / L;
    }
    const cand = [];
    for (let y = 1; y < h - 4 * d - 2; y++) {
      let ok = 0,
        s = 0;
      for (let k = 0; k < 5; k++) {
        const Y = Math.round(y + k * d),
          v = P[Y];
        if (v > 0.62) ok++;
        s += v;
      }
      if (ok >= 4) cand.push({ y, ok, s });
    }
    cand.sort((a, b) => b.ok - a.ok || b.s - a.s);
    const pris = [];
    for (const q of cand) if (!pris.some((p) => Math.abs(p.y - q.y) < 4.5 * d)) {
      // centre de la zone de même score
      const meme = cand.filter((z) => Math.abs(z.y - q.y) <= ep + 2 && z.ok === q.ok && z.s > q.s - 0.35);
      pris.push({ ...q, y: meme.reduce((a, z) => a + z.y, 0) / meme.length });
    }
    for (const q of pris) {
      const p = pistes.find((p) => Math.abs(p.at(-1).y - q.y) < d * 0.45 && c - p.at(-1).c < 14);
      if (p) p.push({ c, ...q });
      else pistes.push([{ c, ...q }]);
    }
  }
  const out = [];
  for (const p of pistes) {
    const bons = p.filter((q) => q.ok === 5);
    if (bons.length < 4 || (p.at(-1).c - p[0].c) * L < w * 0.2) continue;
    const pts = bons.map((q, i) => [(q.c + 0.5) * L, mediane(bons.slice(Math.max(0, i - 1), i + 2).map((z) => z.y))]);
    const haut = (x) => {
      let i = pts.findIndex((q) => q[0] >= x);
      if (i < 0) i = pts.length - 1;
      if (i === 0) i = 1;
      const [a, b] = [pts[i - 1], pts[i]];
      return a[1] + ((b[1] - a[1]) * Math.max(-20 * d, Math.min(x - a[0], b[0] - a[0] + 6 * d))) / (b[0] - a[0]);
    };
    const plat = (x) => haut(Math.max(pts[0][0], Math.min(pts.at(-1)[0], x)));
    out.push({ x0: p[0].c * L, x1: (p.at(-1).c + 1) * L, haut: plat });
  }
  // Étend chaque portée jusqu'au vrai bout de ses lignes.
  for (const p of out) {
    const reste = (x) => [0, 1, 2, 3, 4].filter((k) => [-2, -1, 0, 1, 2].some((q) => B[(Math.round(p.haut(x) + k * d) + q) * w + x])).length >= 4;
    while (p.x0 > 0 && reste(p.x0 - 1)) p.x0--;
    while (p.x1 < w - 1 && reste(p.x1 + 1)) p.x1++;
  }
  return out.sort((a, b) => a.haut((a.x0 + a.x1) / 2) - b.haut((b.x0 + b.x1) / 2));
}

export function lirePage(img) {
  const { w, h } = img,
    B = noircir(img),
    { ep, d } = echelle(B, w, h);
  if (d < 7) return { portees: [], d, ep };
  const P = portees(B, w, h, ep, d),
    N = B.slice(),
    noir = (T, x, y) => (x >= 0 && y >= 0 && x < w && y < h ? T[y * w + x] : 0),
    R = Math.round,
    max = ep * 1.7 + 1;
  // Efface les lignes de portée, sauf là où un signe les traverse.
  for (const p of P)
    for (let x = p.x0; x <= p.x1; x++)
      for (let k = 0; k < 5; k++) {
        const y0 = R(p.haut(x) + k * d);
        let y = -1;
        for (const q of [0, 1, -1, 2, -2]) if (Math.abs(q) <= ep && noir(N, x, y0 + q)) {
          y = y0 + q;
          break;
        }
        if (y < 0) continue;
        let a = y,
          b = y;
        while (noir(N, x, a - 1)) a--;
        while (noir(N, x, b + 1)) b++;
        if (b - a + 1 <= max) for (let q = a; q <= b; q++) N[q * w + x] = 0;
      }

  // Longueur noire verticale depuis (x, y), vers le haut (s = -1) ou le bas (s = 1).
  const trait = (x, y, s) => {
    let n = 0,
      trou = 0;
    for (;;) {
      if (noir(B, x, y + s * n) || noir(B, x - 1, y + s * n) || noir(B, x + 1, y + s * n)) trou = 0;
      else if (++trou > 1) return n - trou;
      n++;
      if (n > 14 * d) return n;
    }
  };
  // Meilleure hampe dans une bande de colonnes.
  const hampe = (x, y, s) => {
    let m = { n: 0, x };
    const [a, b] = s < 0 ? [0.35, 0.85] : [-0.85, -0.35];
    for (let q = R(x + a * d); q <= R(x + b * d); q++) {
      const n = trait(q, R(y + s * 0.1 * d), s);
      if (n > m.n + 1) m = { n, x: q };
    }
    return m.n >= 2.1 * d ? { x: m.x, y: R(y + s * 0.1 * d) + s * m.n, s } : null;
  };
  const ellipse = (a, b, rot, r0 = 0) => {
    const pts = [];
    for (let y = -d; y <= d; y += Math.max(1, d / 14))
      for (let x = -d * 1.3; x <= d * 1.3; x += Math.max(1, d / 14)) {
        const u = x * Math.cos(rot) + y * Math.sin(rot),
          v = -x * Math.sin(rot) + y * Math.cos(rot),
          e = (u / a) ** 2 + (v / b) ** 2;
        if (e <= 1 && e >= r0) pts.push([R(x), R(y)]);
      }
    return pts;
  };
  const rot = -0.42,
    PLEIN = ellipse(0.6 * d, 0.4 * d, rot),
    BORD = ellipse(0.66 * d, 0.46 * d, rot, 0.62),
    BORDS = [BORD, ellipse(0.76 * d, 0.5 * d, -0.62, 0.62)].map((b) => [b, b.filter(([x]) => Math.abs(x) > 0.38 * d)]),
    COEUR = ellipse(0.4 * d, 0.15 * d, rot - 0.15),
    RONDE = ellipse(0.86 * d, 0.5 * d, 0, 0.66),
    CRONDE = ellipse(0.24 * d, 0.3 * d, 0);
  const part = (T, pts, x, y) => {
    let s = 0;
    for (const [a, b] of pts) s += noir(T, x + a, y + b);
    return s / pts.length;
  };
  const blanc = (x, y) => {
    let s = 0;
    const r = Math.max(1, R(d * 0.07));
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) s += noir(N, x + a, y + b);
    return s <= (2 * r + 1) ** 2 * 0.34;
  };

  const e1 = R(0.14 * d),
    cote = (x, y) => noir(N, x, y) || noir(N, x - e1, y) || noir(N, x + e1, y) || noir(N, x, y - e1) || noir(N, x, y + e1);
  for (const [ip, p] of P.entries()) {
    const yd = (x, pas) => p.haut(x) + 4 * d - (pas * d) / 2; // pas 0 : ligne du bas
    const autres = [P[ip - 1], P[ip + 1]];
    p.y = yd;
    /* ---- têtes de notes ---- */
    const cand = [];
    for (let pas = -7; pas <= 15; pas++)
      for (let x = p.x0 + R(2 * d); x < p.x1; x++) {
        const Y = yd(x, pas);
        if (!cote(x + R(0.48 * d), R(Y - 0.15 * d)) || !cote(x - R(0.48 * d), R(Y + 0.15 * d))) continue;
        // Une note entre deux portées appartient à la plus proche.
        const loin = pas < 0 ? -pas : pas > 8 ? pas - 8 : 0;
        if (loin > 2 && autres.some((q) => q && Math.min(Math.abs(q.haut(x) - Y), Math.abs(q.haut(x) + 4 * d - Y)) < (loin * d) / 2)) continue;
        let m = null;
        for (const dy of [0, -0.1, 0.1, 0.2, -0.2]) {
          const y = R(Y + dy * d),
            pl = part(N, PLEIN, x, y);
          if (pl > 0.86) {
            const coins = blanc(R(x - 0.62 * d), R(y - 0.5 * d)) + blanc(R(x + 0.62 * d), R(y + 0.5 * d));
            if (coins) {
              const s = pl + 0.04 * coins - Math.abs(dy) * 0.1;
              if (!m || s > m.s) m = { x, y, pas, s, t: "plein" };
            }
          } else {
            const [b, cotes] = BORDS.map(([bord, c]) => [part(B, bord, x, y), part(N, c, x, y)]).sort((a, b) => Math.min(b[0], b[1] + 0.14) - Math.min(a[0], a[1] + 0.14))[0];
            if (
              b > 0.8 &&
              cotes > 0.66 &&
              pas < 13 &&
              part(N, COEUR, x, y) < ((pas > 9 || pas < -1) && pas % 2 === 0 ? 0.66 : 0.42) &&
              (blanc(x, R(y - 0.78 * d)) || blanc(x, R(y + 0.78 * d))) &&
              [0.66, 0.78].some((k) => blanc(R(x - k * d), R(y - k * 0.79 * d)) || blanc(R(x + k * d), R(y + k * 0.79 * d)))
            ) {
              const s = b - Math.abs(dy) * 0.1 - 0.05 + (0.42 - part(N, COEUR, x, y)) * 0.1;
              if (!m || s > m.s) m = { x, y, pas, s, t: "creux" };
            }
            const r = part(N, RONDE, x, y);
            if (r > 0.72 && pas < 11 && pas > -4 && part(N, CRONDE, x, y) < 0.25) {
              const s = r - Math.abs(dy) * 0.1;
              if (!m || s > m.s) m = { x, y, pas, s, t: "ronde" };
            }
          }
        }
        if (m) cand.push(m);
      }
    cand.sort((a, b) => b.s - a.s);
    const T = [];
    const filet = (x, y) => [-2, -1, 0, 1, 2].some((q) => noir(B, x, R(y) + q));
    for (const c of cand) {
      if (c.pas > 9 || c.pas < -1) {
        const k = c.pas > 0 ? c.pas - (c.pas % 2) : c.pas + (-c.pas % 2),
          y = yd(c.x, k),
          l = (c.t === "ronde" ? 1 : 0.78) * d;
        if (!filet(R(c.x - l), y) || !filet(R(c.x + l), y)) continue;
      }
      if (c.t !== "ronde") {
        const suite = (s) => {
          let n = 0;
          for (let k = 0.75; k <= 1.45; k += 0.1) n += noir(N, R(c.x + s * k * d), c.y);
          return n > 7;
        };
        if (suite(1) || suite(-1)) continue;
      } else if (![-1, 1].every((s) => !noir(N, R(c.x + s * 1.15 * d), c.y) && !noir(N, R(c.x + s * 1.15 * d), R(c.y + 0.2 * d)))) continue;
      if (T.some((q) => Math.abs(q.x - c.x) < 0.75 * d && Math.abs(q.y - c.y) < 0.8 * d && (Math.abs(q.pas - c.pas) < 2))) continue;
      if (c.t !== "ronde") {
        c.haut = hampe(c.x, c.y, -1);
        c.bas = hampe(c.x, c.y, 1);
        if (!c.haut && !c.bas) continue;
      }
      T.push(c);
    }
    // Deux têtes aux deux bouts d'une même hampe : celle qui est dans la ligature est fausse.
    for (let i = T.length; i--; ) {
      const c = T[i];
      if (c.t === "ronde") continue;
      const autre = T.find((q) => q !== c && q.t === "plein" && ((c.bas && q.haut && Math.abs(c.bas.x - q.haut.x) < 0.3 * d && q.y - c.y > 1.9 * d && q.haut.y < c.y + 0.7 * d && c.bas.y > q.y - 0.8 * d) || (c.haut && q.bas && Math.abs(c.haut.x - q.bas.x) < 0.3 * d && c.y - q.y > 1.9 * d && q.bas.y > c.y - 0.7 * d && c.haut.y < q.y + 0.8 * d)));
      if (autre && (c.t === "creux" || c.s < autre.s)) T.splice(i, 1);
    }
    p.tetes = T.sort((a, b) => a.x - b.x);

    /* ---- barres de mesure ---- */
    const barres = [],
      epaisses = [];
    for (let x = p.x0; x <= p.x1; x++) {
      const y1 = R(p.haut(x)),
        y2 = R(p.haut(x) + 4 * d);
      let n = 0;
      for (let y = y1; y <= y2; y++) n += noir(B, x, y);
      if (n < (y2 - y1 + 1) * 0.94) continue;
      if (epaisses.at(-1)?.b === x - 1) epaisses.at(-1).b = x;
      else epaisses.push({ a: x, b: x });
      let a = y1,
        b = y2;
      while (noir(B, x, a - 1) && y1 - a < 3 * d) a--;
      while (noir(B, x, b + 1) && b - y2 < 3 * d) b++;
      const net = y1 - a < 0.45 * d && b - y2 < 0.45 * d;
      const libre = !T.some((t) => Math.abs(t.x - x) < 0.95 * d && t.t !== "ronde" && (t.haut || t.bas));
      if (net && libre) {
        const q = barres.at(-1);
        if (q && x - q.b < 1.2 * d) q.b = x;
        else barres.push({ a: x, b: x });
      }
    }
    for (const q of epaisses) if (q.b - q.a > 0.3 * d) for (let i = T.length; i--; ) if (T[i].x > q.a - 0.8 * d && T[i].x < q.b + 0.8 * d) T.splice(i, 1);
    p.barres = barres.map((q) => (q.a + q.b) / 2).filter((x) => x > p.x0 + 3 * d);
    for (const q of epaisses) if (q.b - q.a > 0.3 * d && q.a > p.x0 + 3 * d && !p.barres.some((x) => Math.abs(x - q.a) < 1.5 * d)) p.barres.push(q.a);
    p.barres.sort((a, b) => a - b);

    /* ---- autres signes ---- */
    const vu = new Uint8Array(w * h > 0 ? (p.x1 - p.x0 + 2) * R(9 * d) : 0),
      W = p.x1 - p.x0 + 2,
      ybase = R(p.haut((p.x0 + p.x1) / 2) - 2.5 * d),
      H = R(9 * d),
      S = [];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (vu[y * W + x] || !noir(N, p.x0 + x, ybase + y)) continue;
        const pile = [[x, y]];
        vu[y * W + x] = 1;
        let [a, b, c, e, n] = [x, x, y, y, 0];
        while (pile.length) {
          const [X, Y] = pile.pop();
          n++;
          if (X < a) a = X;
          if (X > b) b = X;
          if (Y < c) c = Y;
          if (Y > e) e = Y;
          for (let i = -1; i <= 1; i++)
            for (let j = -2; j <= 2; j++) {
              const u = X + i,
                v = Y + j;
              if (u < 0 || v < 0 || u >= W || v >= H || vu[v * W + u] || !noir(N, p.x0 + u, ybase + v)) continue;
              vu[v * W + u] = 1;
              pile.push([u, v]);
            }
        }
        S.push({ x0: p.x0 + a, x1: p.x0 + b, y0: ybase + c, y1: ybase + e, n, l: (b - a + 1) / d, h: (e - c + 1) / d });
      }
    S.sort((a, b) => a.x0 - b.x0);
    p.signes = S;

    /* Un bémol dont la boucle touche une ligne se coupe en deux : recolle la boucle à sa hampe. */
    for (const q of S.filter((s) => s.l < 0.42 && s.h > 2 && s.h < 3)) {
      const i = S.findIndex((s) => s !== q && s.h < 1.7 && s.l < 0.9 && s.x0 > q.x0 && s.x0 - q.x1 < 0.4 * d && s.y0 > q.y0 + 0.8 * d && s.y1 < q.y1 + 0.4 * d);
      if (i < 0) continue;
      q.x1 = S[i].x1;
      q.n += S[i].n;
      q.l = (q.x1 - q.x0 + 1) / d;
      q.b = true;
      S.splice(i, 1);
    }
    /* clé : la boucle de la clé de sol descend sous la portée */
    let sous = 0;
    for (let x = R(p.x0 + 1.2 * d); x < p.x0 + 4.4 * d; x++) for (let y = R(p.haut(x) + 4.35 * d); y < p.haut(x) + 5 * d; y++) sous += noir(N, x, y);
    p.cle = sous > 0.12 * d * d ? "sol" : "fa";
    p.finCle = Math.max(p.x0 + 2.4 * d, ...S.filter((s) => s.x0 < p.x0 + 3.2 * d && s.l > 0.3 && s.l < 3.2 && s.x1 < p.x0 + 4.4 * d && (s.l > 1.3 || s.h < 0.7)).map((s) => s.x1));

    const encre = (s, x0, x1, y0, y1) => {
      let n = 0,
        t = 0;
      const [a, b] = [s.x0 + (s.x1 - s.x0) * x0, s.x0 + (s.x1 - s.x0) * x1],
        [c, e] = [s.y0 + (s.y1 - s.y0) * y0, s.y0 + (s.y1 - s.y0) * y1];
      for (let y = R(c); y <= R(e); y++) for (let x = R(a); x <= R(b); x++, t++) n += noir(B, x, y);
      return n / t;
    };
    // Bémol : hampe à gauche, rien en haut à droite. Bécarre : rien en haut à droite ni en bas à gauche. Dièse : le reste.
    const alteration = (s) => {
      if (s.b) return "b";
      if (s.h < 1.9 || s.h > 3.4 || s.l < 0.45 || s.l > 1.35) return null;
      const hd = encre(s, 0.62, 1, 0, 0.17),
        hg = encre(s, 0, 0.35, 0, 0.17),
        bg = encre(s, 0, 0.35, 0.86, 1),
        bd = encre(s, 0.62, 1, 0.86, 1);
      if (hg > 0.25 && hd < 0.2 && bd > 0.25 && bg < 0.35) return "n";
      if (hg > 0.25 && encre(s, 0.5, 1, 0, 0.32) < 0.22 && encre(s, 0.5, 1, 0.45, 0.95) > 0.2) return "b";
      if (s.h > 2.2) return "#";
      return null;
    };
    /* armure : altérations serrées juste après la clé */
    let fin = p.finCle;
    p.armure = 0;
    for (const s of S.filter((s) => s.x0 > p.finCle - 0.4 * d)) {
      if (s.l < 0.55 && s.h < 0.6) continue;
      if (s.x0 - fin > 1.5 * d) break;
      const a = alteration(s);
      if (!a || a === "n" || T.some((t) => t.x > s.x0 - 0.2 * d && t.x < s.x1 + 0.2 * d && t.y > s.y0 && t.y < s.y1 && t.x > p.finCle + d * 0.6)) break;
      p.armure += a === "b" ? -1 : 1;
      fin = s.x1;
    }
    p.debut = fin;
    for (let i = T.length; i--; ) if (T[i].x < fin + 0.3 * d) T.splice(i, 1);
    p.accidents = S.filter((s) => s.x0 > fin + 0.2 * d)
      .map((s) => ({ x0: s.x0, x1: s.x1, y0: s.y0, y1: s.y1, a: alteration(s) }))
      .filter((s) => s.a);

    for (let i = T.length; i--; ) if (T[i].t === "ronde" && p.accidents.some((s) => T[i].x > s.x0 - 0.3 * d && T[i].x < s.x1 + 0.3 * d && T[i].y > s.y0 && T[i].y < s.y1)) T.splice(i, 1);
    p.trois = S.filter((s) => s.l > 0.35 && s.l < 1.1 && s.h > 0.75 && s.h < 1.6 && (s.y1 < p.haut(s.x0) + 0.3 * d || s.y0 > p.haut(s.x0) + 3.7 * d));

    // Chaque altération va à la tête la plus proche en hauteur, juste à sa droite.
    for (const s of p.accidents) {
      const y = (s.y0 + s.y1) / 2 + (s.a === "b" ? 0.45 * d : 0),
        t = T.filter((t) => t.x - s.x1 > 0.4 * d && t.x - s.x1 < 1.7 * d && Math.abs(t.y - y) < 0.8 * d).sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0];
      if (t) t.alt = s.a;
    }

    /* ---- durées ---- */
    const crochets = (t, q) => {
      // Nombre de ligatures ou de crochets, comptés de chaque côté du bout de la hampe.
      const s = -q.s,
        long = Math.abs(q.y - t.y),
        cote = (dx) => {
          const X = q.x + dx;
          let n = 0,
            k = -R(0.35 * d);
          while (k < long - (t.alt ? 1.45 : 0.72) * d) {
            if (!noir(N, X, q.y + s * k)) {
              k++;
              continue;
            }
            let z = k;
            while (z < long && noir(N, X, q.y + s * z)) z++;
            const e = (z - k) / d;
            if (e > (n ? 0.33 : 0.29) && e < 1.75) n += 1;
            k = z;
          }
          return n;
        };
      const c = (sgn) => mediane([0.32, 0.42, 0.52].map((z) => cote(R(sgn * z * d))));
      return Math.min(3, Math.max(c(-1), c(1)));
    };
    /* point d'allongement : petite tache isolée à droite du signe */
    const point = (x, y, large) =>
      S.some(
        (s) =>
          s.l > 0.18 && s.l < 0.6 && s.h > 0.18 && s.h < 0.62 && s.n > 0.45 * s.l * s.h * d * d &&
          s.x0 > x + (0.55 + large) * d && s.x0 < x + (1.75 + large) * d && Math.abs((s.y0 + s.y1) / 2 - y) < 0.36 * d,
      );
    for (const t of T) {
      const lire = (q) => (q ? crochets(t, q) : 0);
      const base = (n) => (t.t === "ronde" ? "w" : t.t === "creux" ? "h" : ["q", "e", "s", "s"][n]);
      t.dh = t.haut && base(lire(t.haut));
      t.db = t.bas && base(lire(t.bas));
      t.d = t.dh || t.db || "w";
      t.point = point(t.x, t.y - (t.pas % 2 ? 0 : 0.5 * d), t.t === "ronde" ? 0.35 : 0) || (t.pas % 2 === 0 && t.bas && !t.haut && point(t.x, t.y + 0.5 * d, 0));
    }

    /* ---- silences ---- */
    /* le chiffrage de la mesure : deux chiffres l'un sur l'autre après l'armure */
    const chiffre = S.filter((s) => s.x0 > fin && s.x0 < fin + 3 * d && s.h > 1.5 && s.h < 4.4 && s.l > 0.8 && s.l < 2.2 && !T.some((t) => Math.abs(t.x - (s.x0 + s.x1) / 2) < d));
    const mil = (s) => (s.y0 + s.y1) / 2 - p.haut(s.x0);
    for (const a of chiffre) if (a.h > 3.3 || (mil(a) < 2 * d && chiffre.some((b) => b !== a && mil(b) > 2 * d && Math.abs(a.x0 - b.x0) < 0.6 * d))) fin = Math.max(fin, a.x1);
    const loinTete = (s) => !T.some((t) => Math.abs(t.x - (s.x0 + s.x1) / 2) < 0.9 * d && t.y > s.y0 - 0.8 * d && t.y < s.y1 + 0.8 * d) && !p.barres.some((b) => b > s.x0 - 2 && b < s.x1 + 2);
    p.silences = S.filter((s) => s.x0 > fin + 0.5 * d && loinTete(s))
      .map((s) => {
        const plein = s.n / (s.l * s.h * d * d),
          x = (s.x0 + s.x1) / 2,
          haut = p.haut(x),
          mil = (s.y0 + s.y1) / 2;
        if (mil < haut - 0.6 * d || mil > haut + 4.6 * d) return null;
        if (s.l > 0.85 && s.l < 1.7 && s.h > 0.3 && s.h < 0.85 && plein > 0.72) {
          // Pause : pend sous une ligne ; demi-pause : posée dessus.
          const rel = (s.y0 - haut) / d;
          return { x, d: Math.abs(rel - Math.round(rel)) < 0.22 && Math.abs((s.y1 - haut) / d - Math.round((s.y1 - haut) / d)) > 0.2 ? "w" : "h" };
        }
        if (s.h > 2.3 && s.h < 3.4 && s.l > 0.7 && s.l < 1.4 && !alterne(s)) return { x, d: "q" };
        if (s.h > 1.35 && s.h < 2.1 && s.l > 0.7 && s.l < 1.4 && plein < 0.6) return { x, d: "e" };
        return null;
      })
      .filter(Boolean);
    for (const q of p.silences) q.point = [0.5, 1.5, 2.5].some((k) => point(q.x, p.haut(q.x) + k * d, -0.1));
    p.liaisons = S.filter((s) => s.l > 0.9 && s.h < 1.5 && s.n < 0.5 * s.l * s.h * d * d + d);
    function alterne(s) {
      return T.some((t) => t.x > s.x1 && t.x - s.x1 < 1.4 * d && Math.abs((s.y0 + s.y1) / 2 - t.y) < d);
    }
  }
  return { portees: P, d, ep, w, h, N, B };
}

/* ---- de la page à la mélodie ---- */
const TEMPS = { w: 4, h: 2, q: 1, e: 0.5, s: 0.25 },
  LETTRES = "CDEFGAB",
  DEMI = [0, 2, 4, 5, 7, 9, 11];

// Regroupe les portées reliées par un trait à gauche, et corrige une clé ou une armure mal lue grâce aux autres systèmes.
export function systemes(r) {
  const out = [];
  r.portees.forEach((p, i) => {
    const q = r.portees[i - 1];
    let lie = false;
    if (q) {
      const a = Math.round(q.haut(q.x0) + 4 * r.d),
        b = Math.round(p.haut(p.x0));
      for (let x = Math.max(0, Math.round(Math.min(p.x0, q.x0) - 2 * r.d)); x < Math.max(p.x0, q.x0) + r.d * 0.6 && !lie; x++) {
        let n = 0;
        for (let y = a; y < b; y++) n += r.B[y * r.w + x] || r.B[y * r.w + x + 1] || r.B[y * r.w + x - 1] ? 1 : 0;
        lie = n > (b - a) * 0.95;
      }
    }
    if (lie) out.at(-1).push(p);
    else out.push([p]);
  });
  const vote = (t) => {
    const n = {};
    for (const v of t) n[v] = (n[v] || 0) + 1;
    return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0];
  };
  for (const s of out) {
    const pareils = out.filter((q) => q.length === s.length);
    s.forEach((p, i) => (p.cleLue = pareils.length > 2 ? vote(pareils.map((q) => q[i].cle)) : p.cle));
    const a = s.map((p) => p.armure).filter(Boolean);
    s.armures = a;
    s.armure = +(vote(a) ?? 0);
  }
  const commune = +(vote(out.flatMap((s) => s.armures)) ?? 0);
  for (const s of out) if (s.armures.includes(commune)) s.armure = commune;
  if (out.length > 2) {
    const v = +vote(out.map((s) => s.armure));
    if (out.filter((s) => s.armure === v).length > out.length * 0.6) out.forEach((s) => (s.armure ||= v));
  }
  return out;
}

const altere = (armure, lettre) => (armure > 0 ? ("FCGDAEB".slice(0, armure).includes(lettre) ? 1 : 0) : "BEADGCF".slice(0, -armure).includes(lettre) ? -1 : 0);

/* Rend [{ x, t, notes: [{ d, point, lie, hauteur | silence }], voix: [{ t, m, d }] }] : une entrée par mesure.
   armure : dièses (+) ou bémols (-) à la clé, quand l'élève corrige la lecture.
   rang : portée lue dans chaque système. basse : lit la voix du bas quand deux voix partagent la portée. */
export function melodie(r, { rang = 0, basse = false, armure = null } = {}) {
  const mesures = [];
  for (const s of systemes(r)) {
    if (armure !== null) s.armure = armure;
    const p = s[Math.min(rang, s.length - 1)],
      d = r.d;
    const nommer = (p, t, memoire) => {
      const base = p.cleLue === "fa" ? 2 * 7 + 4 : 4 * 7 + 2, // Sol2 ou Mi4 sur la ligne du bas
        n = base + t.pas,
        lettre = LETTRES[n % 7],
        o = Math.floor(n / 7);
      let a = altere(s.armure, lettre);
      if (t.alt) memoire[n] = t.alt === "#" ? 1 : t.alt === "b" ? -1 : 0;
      if (n in memoire) a = memoire[n];
      return { lettre, a, o, m: DEMI[n % 7] + a + 12 * (o + 1) };
    };
    const bornes = [p.debut, ...p.barres.filter((x) => x < p.x1 - 0.5 * d), p.x1 + 2 * d];
    for (let i = 0; i + 1 < bornes.length; i++) {
      const [x0, x1] = [bornes[i], bornes[i + 1]],
        dans = (q) => q.x > x0 && q.x < x1,
        T = p.tetes.filter(dans);
      if (!T.length && !p.silences.some(dans)) continue;
      const cols = [];
      for (const t of T) {
        const c = cols.find((c) => Math.abs(c.x - t.x) < 0.95 * d);
        if (c) c.t.push(t);
        else cols.push({ x: t.x, t: [t] });
      }
      const deux = T.some((t) => t.haut && !t.bas) && T.some((t) => t.bas && !t.haut) && cols.filter((c) => c.t.length > 1).length >= cols.length * 0.4;
      const memoire = {},
        notes = [];
      for (const c of cols) {
        c.t.sort((a, b) => b.pas - a.pas);
        const noms = new Map(c.t.map((t) => [t, nommer(p, t, memoire)]));
        const t = basse ? c.t.at(-1) : c.t[0];
        // À deux voix, une note isolée dont la hampe va du mauvais côté appartient à l'autre voix.
        if (deux && c.t.length === 1 && t.t !== "ronde" && !(basse ? t.db : t.dh)) continue;
        const D = t.t === "ronde" ? "w" : (basse ? t.db || t.dh : t.dh || t.db) || "q";
        const jumeau = c.t.length > 1 && t.dh && t.db && t.t === "plein";
        notes.push({ q: (basse ? t.bas || t.haut : t.haut || t.bas) || null, x: c.x, y: t.y, pas: t.pas, d: jumeau ? (basse ? t.db : t.dh) : D, point: t.point, ...noms.get(t) });
      }
      for (const q of p.silences.filter(dans)) if (!notes.some((n) => Math.abs(n.x - q.x) < 1.1 * d) && !T.some((t) => Math.abs(t.x - q.x) < 0.9 * d)) notes.push({ x: q.x, d: q.d, point: q.point, silence: true });
      notes.sort((a, b) => a.x - b.x);
      for (let k = 1; k < notes.length; k++) {
        const [a, b] = [notes[k - 1], notes[k]];
        if (!a.silence && a.m === b.m && p.liaisons.some((l) => Math.abs(l.x0 - a.x) < 1.3 * d && Math.abs(l.x1 - b.x) < 1.3 * d && Math.abs((l.y0 + l.y1) / 2 - a.y) < 1.4 * d)) a.lie = true;
      }
      const precede = mesures.at(-1)?.fin;
      if (precede && notes[0] && !precede.silence && precede.m === notes[0].m && p.liaisons.some((l) => Math.abs(l.x0 - precede.x) < 1.3 * d && Math.abs(l.x1 - notes[0].x) < 1.3 * d && Math.abs((l.y0 + l.y1) / 2 - precede.y) < 1.4 * d)) precede.lie = true;
      for (let k = 0; k + 2 < notes.length; k++) {
        const g = notes.slice(k, k + 3);
        const relies = [0, 1].every((i) => {
          const [a, b] = [g[i].q, g[i + 1].q];
          if (!a || !b || a.s !== b.s) return false;
          const x = Math.round((a.x + b.x) / 2),
            y = Math.round((a.y + b.y) / 2);
          for (let k = -Math.round(0.7 * d); k < 0.7 * d; k++) if (r.N[(y + k) * r.w + x]) return true;
          return false;
        });
        if (relies && g.every((n) => n.d === "e" && !n.silence && !n.point && !n.triolet) && p.trois.some((q) => Math.abs((q.x0 + q.x1) / 2 - g[1].x) < 1.1 * d)) g.forEach((n) => (n.triolet = true));
      }
      let t = 0;
      for (const n of notes) {
        n.t = t;
        t += TEMPS[n.d] * (n.point ? 1.5 : 1) * (n.triolet ? 2 / 3 : 1);
      }
      // Toutes les notes du système, placées dans le temps d'après la mélodie : elles donnent l'accord.
      const quand = (x) => {
        let k = notes.findLastIndex((n) => n.x <= x + 0.9 * d);
        if (k < 0) k = 0;
        const a = notes[k],
          b = notes[k + 1];
        if (!a || !b || x <= a.x + 0.9 * d) return a?.t ?? 0;
        return a.t + ((b.t - a.t) * (x - a.x)) / (b.x - a.x);
      };
      const voix = [];
      for (const q of s) {
        const mem = {};
        for (const h of q.tetes.filter(dans)) {
          const duree = h.t === "ronde" ? 4 : TEMPS[h.db || h.dh || "q"] * (h.point ? 1.5 : 1);
          voix.push({ t: quand(h.x), m: nommer(q, h, mem).m, d: duree });
        }
      }
      mesures.push({ notes, fin: notes.at(-1), total: Math.round(t * 1000) / 1000, voix, armure: s.armure });
    }
  }
  return mesures;
}
