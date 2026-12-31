// Écrans du cours. Aucun contenu Premium n'est écrit ici : il vient de /api/cours, qui vérifie l'abonnement.
import { chanter } from "./chant.js";
import { monterDechiffrer } from "./dechiffrer.js";
import { INSTRUMENTS, monture, preparerSons, sonner, trousDe } from "./instruments.js";
import { imprimer } from "./impression.js";
import { nbCouplets } from "./paroles.js";
import { monterInstruments } from "./jouer.js";
import { accordsDe, duree, lire, nomNote, sonsDe } from "./musique.js";
import { audio, contexte, hz, note } from "./son.js";

const $ = (i) => document.getElementById(i),
  on = (i, f) => $(i).addEventListener("click", f);
/* ---------- contenu du guide ---------- */
const OPEN = [40, 45, 50, 55, 59, 64],
  SN = ["Mi", "La", "Ré", "Sol", "Si", "Mi"],
  SL = ["E", "A", "D", "G", "B", "E"];
const DG = ["", "index", "majeur", "annulaire", "auriculaire"];
const PAT = { base: ["Base", "↓–↓–↓–↓–"], croches: ["Croches", "↓↑↓↑↓↑↓↑"], pop: ["Pop / folk", "↓–↓↑–↑↓↑"] };
const PROG = ["Em Am", "A D E", "A D E A", "G D Em C", "C Am Dm G", "C F", "Em", "Am E"];
const NF = ["Do", "Do♯", "Ré", "Ré♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"],
  nm = (m) => NF[m % 12];
const PARTS = [
  ["Accordage", 3, "Accordez les six cordes, de la plus grave à la plus aiguë."],
  ["Échauffement", 4, "L’araignée, lentement : chaque note doit sonner clairement."],
  ["Accords et rythme", 8, "Travaillez les accords de votre semaine, puis ajoutez le rythme."],
  ["Plaisir", 5, "Jouez une chanson que vous aimez."],
];
const MODES = [
  "1 2 3 4 5 6 7",
  "1 2 ♭3 4 5 6 ♭7",
  "1 ♭2 ♭3 4 5 ♭6 ♭7",
  "1 2 3 ♯4 5 6 7",
  "1 2 3 4 5 6 ♭7",
  "1 2 ♭3 4 5 ♭6 ♭7",
  "1 ♭2 ♭3 4 ♭5 ♭6 ♭7",
];

/* ---------- cours envoyé par le serveur : les contenus Premium arrivent sans leurs données pour un compte gratuit ---------- */
const reponse = await fetch("/api/cours", { cache: "no-store" }).catch(() => null);
if (reponse?.status === 401) {
  location.replace("/connexion?suite=/cours");
  await new Promise(() => {});
}
if (!reponse?.ok) {
  $("chargement").textContent = "Le cours n’a pas pu se charger. Vérifiez votre connexion, puis rechargez la page.";
  throw new Error("Cours indisponible");
}
const cours = await reponse.json(),
  premium = cours.premium;
const liste = (t) => cours.contenus.filter((c) => c.type === t),
  ouverts = (t) => liste(t).filter((c) => !c.verrouille);
const CH = Object.fromEntries(
  ouverts("accord").map((c) => [c.titre, { id: c.id, n: c.donnees.nom, f: c.donnees.cases, d: c.donnees.doigts }]),
);
const G = Object.fromEntries(ouverts("gamme").map((c) => [c.id.slice(6), { titre: c.titre, ...c.donnees }]));
const SONGS = Object.fromEntries(ouverts("morceau").map((c) => [c.id, { titre: c.titre, niveau: c.niveau, ...c.donnees }]));
const EX = liste("exercice");
const PROGS = PROG.filter((p) => p.split(" ").every((c) => CH[c]));
const TABS = {
  araignee: [1, 2, 3, 4].map((c) => [0, c]).concat([1, 2, 3, 4].map((c) => [1, c])),
  arpege: [
    [0, 0],
    [3, 0],
    [4, 0],
    [5, 0],
    [4, 0],
    [3, 0],
  ],
  do: G.do?.notes,
};
const LOCK =
  '<svg class="lock" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 7V5a3.5 3.5 0 017 0v2M3 7h10v7H3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
const offre = (t) => {
  $("offreTitre").textContent = t;
  $("offre").showModal();
};
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-offre]")?.dataset.offre;
  if (t) offre(t);
});

/* réglages de l'appareil */
let S = {};
try {
  S = JSON.parse(localStorage.getItem("guitare-reglages")) || {};
} catch {}
const get = (k, d) => S[k] ?? d;
const put = (k, v) => {
  S[k] = v;
  try {
    localStorage.setItem("guitare-reglages", JSON.stringify(S));
  } catch {}
};

/* progression : enregistrée sur le compte */
const fait = new Set(cours.progression),
  jours = Object.fromEntries(cours.jours.map((j) => [j.jour, j.secondes]));
const records = Object.fromEntries(cours.records.map((r) => [[r.a, r.b].sort().join(" "), r.score]));
const say = (t) => ($("sync").textContent = t);
const RATE = "Pas enregistré : vérifiez votre connexion, puis réessayez.";
async function envoyer(methode, url, corps) {
  try {
    const r = await fetch(url, {
      method: methode,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corps),
      keepalive: true,
    });
    if (r.status === 401) {
      location.assign("/connexion?raison=inactivite&suite=/cours");
      return false;
    }
    say(r.ok ? "Progression enregistrée sur votre compte." : RATE);
    return r.ok;
  } catch {
    say(RATE);
    return false;
  }
}
async function marquer(id, oui, redessiner) {
  fait[oui ? "add" : "delete"](id);
  redessiner();
  if (!(await envoyer("PUT", "/api/progression", { contenuId: id, atteint: oui }))) {
    fait[oui ? "delete" : "add"](id);
    redessiner();
  }
}

/* ---------- accords et clic ---------- */
let ring = [];
const notesDe = (k) => CH[k].f.map((f, i) => (f < 0 ? null : OPEN[i] + f)).filter((x) => x !== null);
/* c : notes de l'accord, de la plus grave à la plus aiguë */
function chordAt(c, t, up, v = 0.4, gap = 0.018) {
  for (const g of ring) g.gain.setTargetAtTime(0, t, 0.02);
  ring = [];
  const n = [...c];
  if (up) n.reverse().splice(4);
  n.forEach((m, i) => ring.push(note(m, t + i * gap, up ? v * 0.7 : v)));
  return ring;
}
function click(t, hi) {
  const a = audio(),
    o = a.createOscillator(),
    g = a.createGain();
  o.frequency.value = hi ? 1500 : 1000;
  g.gain.setValueAtTime(0.35, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + 0.06);
}

/* ---------- transport : métronome et accompagnement ---------- */
let bpm = get("bpm", 60),
  pat = get("pat", "base"),
  prog = get("prog", "Em Am"),
  oG = true,
  oC = true,
  run = null;
function halt() {
  if (!run) return;
  clearInterval(run.id);
  run.ev.forEach(clearTimeout);
  if (contexte()) for (const g of ring) g.gain.setTargetAtTime(0, contexte().currentTime, 0.04);
  ring = [];
  run = null;
  ui();
}
function start(jam) {
  halt();
  stopSeq();
  const a = audio();
  run = { jam, ev: [], n: jam ? -8 : 0, t: a.currentTime + 0.12 };
  const go = () => {
    if (!run) return;
    if (run.t < a.currentTime - 0.3) run.t = a.currentTime + 0.05;
    while (run.t < a.currentTime + 0.15) {
      const n = run.n,
        t = run.t,
        b = ((n % 8) + 8) % 8;
      if (b % 2 === 0 && (!jam || oC || n < 0)) click(t, b === 0);
      const cs = prog.split(" "),
        ci = n < 0 ? -1 : Math.floor(n / 8) % cs.length;
      if (jam && n >= 0 && oG) {
        const p = PAT[pat][1][b];
        if (p !== "–") chordAt(notesDe(cs[ci]), t, p === "↑");
      }
      if (jam) {
        run.ev = run.ev.slice(-8);
        run.ev.push(setTimeout(() => beat(b, ci), Math.max(0, (t - a.currentTime) * 1000)));
      }
      run.n++;
      run.t += 30 / bpm;
    }
  };
  run.id = setInterval(go, 25);
  go();
  ui();
}
function beat(b, ci) {
  [...$("beat").children].forEach((e, i) => e.classList.toggle("now", i === b));
  [...$("chg").children].forEach((e, i) => e.classList.toggle("now", i === ci));
}
function ui() {
  $("mini").textContent = (run ? "Arrêter " : "Métronome ") + bpm;
  $("mini").setAttribute("aria-pressed", !!run);
  $("jam").textContent = run?.jam ? "Arrêter" : "Jouer";
  $("bpmV").textContent = bpm;
  $("bpm").value = bpm;
  if (premium) $("gTempo").textContent = "au tempo " + bpm + ", une note par temps";
  if (!run) beat(-1, -1);
}
function tempo(v) {
  bpm = Math.min(160, Math.max(40, Math.round(v)));
  put("bpm", bpm);
  ui();
}
/* suites de notes : gammes, tablatures, modes */
let seq = null;
function stopSeq() {
  if (!seq) return;
  seq.ev.forEach(clearTimeout);
  seq.gs.forEach((g) => {
    g.gain.cancelScheduledValues(contexte().currentTime);
    g.gain.setTargetAtTime(0, contexte().currentTime, 0.04);
  });
  ring = [];
  seq.done();
  seq = null;
}
function play(ms, dt, mark, done) {
  halt();
  stopSeq();
  const a = audio(),
    t0 = a.currentTime + 0.1;
  const me = (seq = {
    ev: [],
    gs: [],
    done: () => {
      mark(-1);
      done?.();
    },
  });
  ms.forEach((m, i) => {
    me.gs.push(note(m, t0 + i * dt, 0.5));
    me.ev.push(setTimeout(() => mark(i), (0.1 + i * dt) * 1000));
  });
  me.ev.push(
    setTimeout(
      () => {
        if (seq === me) {
          me.done();
          seq = null;
        }
      },
      (0.1 + ms.length * dt) * 1000 + 200,
    ),
  );
}

/* morceau : ev = [{t,d,m,c,i}] en secondes (m note, c accord, i repère à l'écran) */
function playEv(ev, len, mark, done, loop) {
  halt();
  stopSeq();
  const a = audio(),
    me = (seq = {
      ev: [],
      gs: [],
      done: () => {
        mark(-1);
        done?.();
      },
    });
  const go = (t0) => {
    for (const e of ev) {
      const t = t0 + e.t;
      if (e.m != null && e.chant != null)
        // Les notes chantées se préparent au fil du morceau : les vieux téléphones suivent.
        me.ev.push(setTimeout(() => me.gs.push(chanter(e.m, t, e.d, e.v ?? 1, e.chant)), Math.max(0, (t - 1.5 - a.currentTime) * 1000)));
      else if (e.m != null) {
        const g = e.inst ? sonner(e.inst, e.m, t, e.d, e.v ?? 0.6) : note(e.m, t, e.v ?? 0.6);
        if (!e.inst) g.gain.setTargetAtTime(0, t + e.d, 0.06);
        me.gs.push(g);
      }
      if (e.c) me.gs.push(...chordAt(e.c, t, false, 0.16));
      if (e.i != null) me.ev.push(setTimeout(() => mark(e.i), Math.max(0, (t - a.currentTime) * 1000)));
    }
    me.ev.push(
      setTimeout(
        () => {
          if (seq !== me) return;
          if (loop()) {
            me.gs = me.gs.slice(-60);
            me.ev = [];
            go(t0 + len);
          } else {
            me.done();
            seq = null;
          }
        },
        (t0 + len - a.currentTime - (loop() ? 0.12 : -0.3)) * 1000,
      ),
    );
  };
  go(a.currentTime + 0.12);
}

/* ---------- dessins ---------- */
function chordSvg(k, big) {
  const c = CH[k],
    x = (i) => 30 + i * 28,
    H = 48;
  let s = `<svg viewBox="0 0 200 ${big ? 262 : 250}" role="${big ? "group" : "img"}" aria-label="Schéma de l’accord ${k}"><rect x="18" y="40" width="164" height="206" fill="var(--wood)"/><rect x="18" y="40" width="10" height="206" fill="var(--wood2)"/><rect x="16" y="34" width="168" height="8" rx="2" fill="#f4ecd9"/>`;
  for (let f = 1; f <= 4; f++) s += `<rect x="18" y="${40 + f * H}" width="164" height="3" fill="#d6d3cc"/>`;
  s += `<circle cx="100" cy="${40 + H * 2.5}" r="5" fill="#e9e4d6" opacity=".7"/>`;
  c.f.forEach((f, i) => {
    const X = x(i),
      w = 3.4 - i * 0.45;
    s += `<g ${big ? `role="button" tabindex="0" data-s="${i}" aria-label="Corde de ${SN[i]}, ${f < 0 ? "ne pas jouer" : f ? "case " + f + ", " + DG[c.d[i]] : "à vide"}"` : ""}><rect x="${X - 14}" y="4" width="28" height="244" fill="transparent"/><line x1="${X}" x2="${X}" y1="36" y2="246" stroke="${i < 3 ? "#d9b36c" : "#e8e8e6"}" stroke-width="${w}"/>`;
    s +=
      f < 0
        ? `<path d="M${X - 6} 12l12 12m0-12l-12 12" stroke="var(--ink)" stroke-width="3" fill="none"/>`
        : f === 0
          ? `<circle cx="${X}" cy="18" r="6.5" stroke="var(--ink)" stroke-width="2.5" fill="none"/>`
          : `<circle cx="${X}" cy="${40 + f * H - 20}" r="12.5" fill="#fff"/><text x="${X}" y="${40 + f * H - 14.5}" text-anchor="middle" font-size="16" font-weight="600" fill="#21120e">${c.d[i]}</text>`;
    s += "</g>";
  });
  return s + "</svg>";
}
function fretSvg(g) {
  const fx = (f) => (f === 0 ? 92 : 120 + f * 130 - 65),
    y = (s) => 50 + (5 - s) * 36;
  let s = `<svg viewBox="-28 0 818 262" role="group" aria-label="Manche, ${G[g].titre}"><rect x="118" y="32" width="660" height="216" fill="var(--wood)"/><rect x="118" y="238" width="660" height="10" fill="var(--wood2)"/><circle cx="445" cy="140" r="9" fill="#e9e4d6" opacity=".6"/><circle cx="705" cy="140" r="9" fill="#e9e4d6" opacity=".6"/><rect x="113" y="30" width="9" height="220" rx="2" fill="#f4ecd9"/>`;
  for (let f = 1; f <= 5; f++)
    s += `<rect x="${118 + f * 130}" y="32" width="4" height="216" fill="#d6d3cc"/><text x="${fx(f)}" y="20" text-anchor="middle" font-size="15" fill="var(--ink)">case ${f}</text>`;
  s += `<text x="92" y="20" text-anchor="middle" font-size="15" fill="var(--ink)">à vide</text>`;
  OPEN.forEach(
    (_, i) =>
      (s += `<text x="-26" y="${y(i) + 5}" font-size="15" fill="var(--ink)">${SN[i]}${i === 0 ? " grave" : i === 5 ? " aigu" : ""}</text><line x1="120" x2="778" y1="${y(i)}" y2="${y(i)}" stroke="${i < 3 ? "#d9b36c" : "#e8e8e6"}" stroke-width="${3.4 - i * 0.45}"/>`),
  );
  G[g].notes.forEach((n, i) => {
    const t = i === 0 || i === 7;
    s += `<g role="button" tabindex="0" data-n="${i}" aria-label="${i + 1} : ${n[2]}"><circle cx="${fx(n[1])}" cy="${y(n[0])}" r="17" fill="${t ? "#c4122f" : "#fff"}" stroke="#21120e" stroke-width="0"/><text x="${fx(n[1])}" y="${y(n[0]) + 5}" text-anchor="middle" font-size="14" font-weight="600" fill="${t ? "#fff" : "#21120e"}">${n[2]}</text><text x="${fx(n[1]) + (n[1] ? 27 : -26)}" y="${y(n[0]) - 5}" text-anchor="middle" font-size="14" font-weight="600" fill="${n[1] ? "#fff" : "var(--ink)"}">${i + 1}</text></g>`;
  });
  return s + "</svg>";
}
function gauge(c) {
  const a = Math.max(-50, Math.min(50, c ?? 0)) * 1.3,
    ok = c != null && Math.abs(c) <= 5;
  let s = '<svg viewBox="0 0 400 200" aria-hidden="true">';
  for (let i = -50; i <= 50; i += 5) {
    const r = ((i * 1.3 - 90) * Math.PI) / 180,
      L = i % 25 ? 12 : 24;
    s += `<line x1="${200 + 175 * Math.cos(r)}" y1="${190 + 175 * Math.sin(r)}" x2="${200 + (175 - L) * Math.cos(r)}" y2="${190 + (175 - L) * Math.sin(r)}" stroke="${i === 0 ? "var(--accent)" : "var(--ink)"}" stroke-width="${i === 0 ? 7 : 3}"/>`;
  }
  return (
    s +
    `<g transform="rotate(${a} 200 190)" opacity="${c == null ? 0.35 : 1}"><path d="M200 36l5 154h-10z" fill="${ok ? "var(--accent)" : "var(--ink)"}"/></g><circle cx="200" cy="190" r="10" fill="var(--ink)"/></svg>`
  );
}
const tabHtml = (k) => {
  const t = TABS[k];
  return `<div class="stack-y" data-tabk="${k}"><div class="scroll"><div class="tab" style="grid-template-columns:auto repeat(${t.length},34px)">${[5, 4, 3, 2, 1, 0].map((s) => `<em>${s === 5 ? "e" : SL[s]}</em>` + t.map((n, i) => `<span data-i="${i}">${n[0] === s ? `<b>${n[1]}</b>` : "&nbsp;"}</span>`).join("")).join("")}</div></div><div><button data-play="${k}">Écouter la tablature</button></div></div>`;
};

/* ---------- séance ---------- */
let sess = { p: 0, l: PARTS.map((p) => p[1] * 60) },
  timer = null,
  last = 0,
  acc = 0;
try {
  const s = JSON.parse(localStorage.getItem("guitare-seance"));
  if (s?.l?.length === 4) sess = s;
} catch {}
const day = (d = new Date()) =>
  d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const mmss = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
const keep = () => {
  try {
    localStorage.setItem("guitare-seance", JSON.stringify(sess));
  } catch {}
};
async function flush() {
  const s = Math.min(1200, Math.floor(acc)),
    j = day();
  keep();
  if (s < 1) return;
  acc -= s;
  jours[j] = (jours[j] || 0) + s;
  drawDays();
  if (!(await envoyer("POST", "/api/pratique", { jour: j, secondes: s }))) {
    acc += s;
    jours[j] -= s;
    drawDays();
  }
}
function drawClock() {
  const r = Math.ceil(sess.l[sess.p]),
    all = sess.l.every((x) => x <= 0);
  $("clock").textContent = mmss(r);
  $("partTip").textContent = all ? "Séance terminée. Rangez la guitare dans sa housse, et à demain." : PARTS[sess.p][2];
  $("play").textContent = timer ? "Pause" : sess.l.some((x, i) => x < PARTS[i][1] * 60) ? "Reprendre" : "Commencer";
  $("play").disabled = all;
  [...$("parts").children].forEach((b, i) => {
    b.setAttribute("aria-pressed", i === sess.p);
    b.querySelector("i").style.width = 100 - (sess.l[i] / (PARTS[i][1] * 60)) * 100 + "%";
  });
}
function pause() {
  clearInterval(timer);
  timer = null;
  flush();
  drawClock();
}
function step() {
  const n = Date.now(),
    d = Math.min((n - last) / 1000, sess.l[sess.p]);
  last = n;
  sess.l[sess.p] -= d;
  acc += d;
  if (acc >= 30) flush();
  if (sess.l[sess.p] <= 0.05) {
    sess.l[sess.p] = 0;
    [64, 67, 72].forEach((m, i) => note(m, audio().currentTime + 0.05 + i * 0.15, 0.5));
    const k = sess.l.findIndex((x) => x > 0);
    if (k < 0) return pause();
    sess.p = k;
  }
  drawClock();
}
on("play", () => {
  if (timer) return pause();
  audio();
  if (sess.l[sess.p] <= 0) sess.p = sess.l.findIndex((x) => x > 0);
  last = Date.now();
  timer = setInterval(step, 250);
  drawClock();
});
on("next", () => {
  sess.p = (sess.p + 1) % 4;
  keep();
  drawClock();
});
on("reset", () => {
  if (timer) pause();
  sess = { p: 0, l: PARTS.map((p) => p[1] * 60) };
  keep();
  drawClock();
});
$("parts").innerHTML = PARTS.map((p, i) => `<button data-i="${i}" style="--w:${p[1] + 2}">${p[0]}<br>${p[1]} min<i></i></button>`).join("");
$("parts").onclick = (e) => {
  const b = e.target.closest("button");
  if (b) {
    sess.p = +b.dataset.i;
    keep();
    drawClock();
  }
};
function drawDays() {
  if (!premium) {
    const m = Math.round((jours[day()] || 0) / 60);
    $("weekMin").textContent = m ? `${m} min jouées aujourd’hui` : "Vos minutes du jour apparaîtront ici";
    return;
  }
  const a = [...Array(7)].map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - 6 + i);
      return [d.toLocaleDateString("fr", { weekday: "short" }).replace(".", ""), Math.round((jours[day(d)] || 0) / 60)];
    }),
    m = Math.max(20, ...a.map((x) => x[1])),
    t = a.reduce((s, x) => s + x[1], 0);
  $("weekMin").textContent = t ? `${t} min jouées ces 7 derniers jours` : "Vos minutes de jeu apparaîtront ici, jour par jour";
  $("days").style.height = t ? "" : "32px";
  $("days").innerHTML = a.map((x) => `<div>${x[1] || ""}<i style="height:${(x[1] / m) * 78}px"></i>${x[0]}</div>`).join("");
}
function drawSeance() {
  drawDays();
  drawClock();
  $("weeks").innerHTML = liste("semaine")
    .map((w, i) => {
      if (w.verrouille)
        return `<button class="ferme" data-offre="Semaine ${i + 1} : ${w.titre}"><b>${i + 1}</b>${LOCK}<span><strong>${w.titre}</strong><br>Avec Premium</span></button>`;
      const d = fait.has(w.id);
      return `<label class="${d ? "done" : ""}"><b>${i + 1}</b><input type="checkbox" id="${w.id}" ${d ? "checked" : ""} aria-label="Semaine ${i + 1}, objectif atteint"><span><strong>${w.titre}</strong><br>Objectif : ${w.donnees.objectif}</span></label>`;
    })
    .join("");
  const open = new Set([...document.querySelectorAll("#exos details[open]")].map((d) => d.dataset.id)),
    premiere = !$("exos").children.length,
    first = EX.find((e) => !e.verrouille && !fait.has(e.id))?.id;
  $("exos").innerHTML = EX.map((e, i) => {
    if (e.verrouille)
      return `<button class="exo" data-offre="Exercice ${i + 1} : ${e.titre}"><b class="pas">${i + 1}</b><h3>${e.titre}</h3><span>Avec Premium</span>${LOCK}</button>`;
    const d = fait.has(e.id),
      x = e.donnees,
      o = x.outils || {};
    return `<details class="${d ? "done" : ""}" data-id="${e.id}" ${(premiere ? e.id === first : open.has(e.id)) ? "open" : ""}><summary><b class="pas">${i + 1}</b><h3>${e.titre}</h3>${d ? '<span class="ok">Atteint</span>' : ""}<span>${x.minutes} min</span><svg viewBox="0 0 16 10" aria-hidden="true"><path d="M2 2l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.5"/></svg></summary><div class="stack-y"><ol>${x.etapes.map((t) => `<li>${t}</li>`).join("")}</ol>${o.tab && TABS[o.tab] ? tabHtml(o.tab) : ""}<div class="row">${o.met ? `<button data-met="${o.met}">Métronome à ${o.met}</button>` : ""}${o.chord ? `<button data-chord="${o.chord}">Voir l’accord ${o.chord}</button>` : ""}${o.chg ? `<button data-chg="${o.chg.join(" ")}">Minute ${o.chg.join(" – ")}</button>` : ""}${o.jam ? `<button data-jam="${i}">Jouer ${o.jam[1].replaceAll(" ", " – ")}</button>` : ""}</div><label class="goal"><input type="checkbox" id="${e.id}" ${d ? "checked" : ""}>Objectif : ${x.objectif}.</label></div></details>`;
  }).join("");
}
for (const id of ["weeks", "exos"])
  $(id).onchange = (e) => {
    const i = e.target.id;
    marquer(i, e.target.checked, () => {
      drawSeance();
      $(i)?.focus();
    });
  };
$("exos").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.met) {
    tempo(+d.met);
    start(false);
  }
  if (d.chord) {
    setChord(d.chord);
    location.hash = "accords";
  }
  if (d.chg) {
    [$("cA").value, $("cB").value] = d.chg.split(" ");
    resetChg();
    location.hash = "accords";
    setTimeout(() => $("cA").closest(".stack-y").scrollIntoView(), 60);
  }
  if (d.jam) {
    const j = EX[d.jam].donnees.outils.jam;
    pat = j[0];
    prog = j[1];
    put("pat", pat);
    put("prog", prog);
    tempo(j[2]);
    drawR();
    location.hash = "rythme";
  }
};
document.addEventListener("click", (e) => {
  const k = e.target.closest("[data-play]")?.dataset.play;
  if (!k) return;
  const box = e.target.closest("[data-tabk]");
  play(
    TABS[k].map((n) => OPEN[n[0]] + n[1]),
    60 / bpm,
    (i) => box.querySelectorAll("span").forEach((s) => s.classList.toggle("now", +s.dataset.i === i)),
  );
});

/* ---------- accords ---------- */
let cur = "Em";
function setChord(k) {
  cur = k;
  const c = CH[k];
  $("chName").textContent = k + ", " + c.n;
  $("chFing").textContent =
    c.f
      .map((f, i) => (f > 0 ? `${SN[i]}${i === 5 ? " aigu" : i === 0 ? " grave" : ""} case ${f} (${DG[c.d[i]]})` : ""))
      .filter(Boolean)
      .join(", ") + ".";
  $("chNotes").textContent =
    "Notes jouées : " +
    c.f
      .map((f, i) => (f < 0 ? "" : nm(OPEN[i] + f)))
      .filter(Boolean)
      .join(", ") +
    ".";
  $("chord").innerHTML = chordSvg(k, true);
  $("pick").innerHTML = liste("accord")
    .map(({ titre: x, verrouille }) =>
      verrouille
        ? `<button class="ferme" data-offre="L’accord ${x}" aria-label="${x}, avec Premium">${x}${LOCK}</button>`
        : `<button aria-pressed="${x === k}" data-k="${x}">${x}</button>`,
    )
    .join("");
}
$("pick").onclick = (e) => {
  const k = e.target.dataset.k;
  if (k) {
    setChord(k);
    $("pick").querySelector(`[data-k=${k}]`).focus();
    halt();
    stopSeq();
    chordAt(notesDe(k), audio().currentTime + 0.03, false, 0.45, 0.035);
  }
};
on("strum", () => {
  halt();
  stopSeq();
  chordAt(notesDe(cur), audio().currentTime + 0.03, false, 0.45, 0.035);
});
on("arp", () => play(notesDe(cur), 0.45, () => {}));
const keyable = (id, f) => {
  $(id).addEventListener("click", f);
  $(id).addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      f(e);
    }
  });
};
keyable("chord", (e) => {
  const i = e.target.closest("[data-s]")?.dataset.s;
  if (i && CH[cur].f[i] >= 0) note(OPEN[i] + CH[cur].f[i]);
});
$("cA").innerHTML = $("cB").innerHTML = Object.keys(CH)
  .map((k) => `<option>${k}</option>`)
  .join("");
$("cB").value = "Am";
let n = 0,
  cEnd = 0,
  cT = null;
const pair = () => [CH[$("cA").value].id, CH[$("cB").value].id].sort().join(" ");
function chgText() {
  const b = records[pair()] || 0;
  $("chgInfo").textContent =
    (cT ? "" : n ? "Corrigez le nombre si besoin, puis enregistrez. " : "") +
    `Objectif : 30 par minute.${b ? ` Votre record : ${b}.` : ""}`;
}
function drawChg() {
  $("cnt").textContent = n;
  $("chgGo").textContent = cT ? `Arrêter, ${Math.max(0, Math.ceil((cEnd - Date.now()) / 1000))} s` : "Lancer la minute";
  $("chgSave").disabled = !!cT || !n;
}
function stopChg() {
  clearInterval(cT);
  cT = null;
  drawChg();
  chgText();
}
function resetChg() {
  n = 0;
  stopChg();
}
function add(d) {
  n = Math.min(200, Math.max(0, n + d));
  drawChg();
  if (!cT) chgText();
}
on("plus", () => add(1));
on("minus", () => add(-1));
on("chgGo", () => {
  if (cT) return stopChg();
  if ($("cA").value === $("cB").value) {
    $("chgInfo").textContent = "Choisissez deux accords différents.";
    return;
  }
  n = 0;
  cEnd = Date.now() + 60000;
  audio();
  cT = setInterval(() => {
    if (Date.now() >= cEnd) {
      note(72);
      stopChg();
    } else drawChg();
  }, 200);
  drawChg();
  chgText();
});
on("chgSave", async () => {
  const k = pair(),
    b = records[k] || 0,
    v = n,
    [a, c] = k.split(" ");
  $("chgSave").disabled = true;
  if (!(await envoyer("POST", "/api/scores", { a, b: c, score: v }))) {
    drawChg();
    $("chgInfo").textContent = RATE;
    return;
  }
  n = 0;
  drawChg();
  if (!premium) {
    $("chgInfo").textContent = `${v} enregistré. Vos records s’affichent avec Premium.`;
    return;
  }
  records[k] = Math.max(b, v);
  drawBest();
  $("chgInfo").textContent = v > b ? `Nouveau record : ${v}.` : `${v} enregistré. Votre record reste ${b}.`;
});
$("cA").onchange = $("cB").onchange = resetChg;
document.addEventListener("keydown", (e) => {
  if (e.key === " " && cT && !$("v-accords").hidden) {
    e.preventDefault();
    if (!e.repeat) add(1);
  }
});
document.addEventListener("keyup", (e) => {
  if (e.key === " " && cT) e.preventDefault();
});
function drawBest() {
  const box = $("best");
  box.textContent = "";
  if (!premium) {
    box.textContent = "Premium garde vos records pour chaque paire d’accords.";
    return;
  }
  const a = Object.entries(records)
      .filter((r) => r[1] > 0)
      .sort((x, y) => y[1] - x[1]),
    nom = Object.fromEntries(liste("accord").map((c) => [c.id, c.titre]));
  if (!a.length) {
    box.textContent = "Lancez une première minute pour voir vos scores ici.";
    return;
  }
  const t = document.createElement("table");
  for (const [k, v] of a) {
    const r = t.insertRow();
    r.insertCell().textContent = k
      .split(" ")
      .map((x) => nom[x])
      .join(" – ");
    r.insertCell().textContent = v + " par minute";
  }
  box.append(t);
}

/* ---------- rythme ---------- */
function drawR() {
  if (!PAT[pat]) pat = "base";
  if (!PROGS.includes(prog)) prog = PROGS[0];
  $("pats").innerHTML = Object.keys(PAT)
    .map((k) => `<button data-k="${k}" aria-pressed="${k === pat}">${PAT[k][0]}</button>`)
    .join("");
  $("beat").innerHTML = [...PAT[pat][1]].map((c, i) => `<div><span>${c}</span>${i % 2 ? "et" : i / 2 + 1}</div>`).join("");
  $("prog").innerHTML = PROGS.map((p) => `<option value="${p}" ${p === prog ? "selected" : ""}>${p.replaceAll(" ", " – ")}</option>`).join(
    "",
  );
  $("chg").innerHTML = prog
    .split(" ")
    .map((c) => `<div>${c}${chordSvg(c)}</div>`)
    .join("");
}
$("pats").onclick = (e) => {
  const k = e.target.dataset.k;
  if (k) {
    pat = k;
    put("pat", k);
    drawR();
    $("pats").querySelector(`[data-k=${k}]`).focus();
  }
};
$("prog").onchange = (e) => {
  prog = e.target.value;
  put("prog", prog);
  drawR();
  if (run?.jam) start(true);
};
$("bpm").oninput = (e) => {
  bpm = +e.target.value;
  ui();
};
$("bpm").onchange = () => tempo(bpm);
on("b-", () => tempo(bpm - 5));
on("b+", () => tempo(bpm + 5));
on("jam", () => (run?.jam ? halt() : start(true)));
on("mini", () => (run ? halt() : start(false)));
let taps = [];
on("tap", () => {
  const t = Date.now();
  if (t - taps.at(-1) > 2000) taps = [];
  taps.push(t);
  taps = taps.slice(-5);
  if (taps.length > 1) tempo((60000 * (taps.length - 1)) / (t - taps[0]));
});
$("oG").checked = $("oC").checked = true;
$("oG").onchange = (e) => (oG = e.target.checked);
$("oC").onchange = (e) => (oC = e.target.checked);

/* ---------- gammes ---------- */
let g = "do",
  back = false;
function drawG() {
  if (!premium) return;
  $("gName").textContent = G[g].titre;
  $("gPick").innerHTML = Object.keys(G)
    .map((k) => `<button data-k="${k}" aria-pressed="${k === g}">${G[k].titre.split(/ majeur|,/)[0]}</button>`)
    .join("");
  $("fret").innerHTML = fretSvg(g);
  $("gTip").textContent =
    "Suivez les numéros de 1 à 8, puis redescendez, en alternant coup de médiator bas et haut. Rouge = tonique. " +
    (g === "forme"
      ? "L’index est en case 2 : glissez toute la forme pour changer de tonalité."
      : "Index en case 1, majeur en case 2, annulaire en case 3, auriculaire en case 4.");
}
if (premium) {
  $("gPick").onclick = (e) => {
    const k = e.target.dataset.k;
    if (k) {
      stopSeq();
      g = k;
      drawG();
      drawGS();
      $("gPick").querySelector(`[data-k=${k}]`).focus();
    }
  };
  on("gDown", () => {
    back = !back;
    $("gDown").setAttribute("aria-pressed", back);
  });
  on("gPlay", () => {
    if (seq) return stopSeq();
    let o = [0, 1, 2, 3, 4, 5, 6, 7];
    if (back) o = o.concat([6, 5, 4, 3, 2, 1, 0]);
    const ns = G[g].notes;
    play(
      o.map((i) => OPEN[ns[i][0]] + ns[i][1]),
      60 / bpm,
      (i) =>
        $("fret")
          .querySelectorAll("[data-n]")
          .forEach((e) => {
            const h = i >= 0 && +e.dataset.n === o[i];
            const c = e.querySelector("circle");
            c.setAttribute("stroke-width", h ? 5 : 0);
            c.setAttribute("stroke", "#ffcf3f");
            c.setAttribute("r", h ? 21 : 17);
          }),
      () => ($("gPlay").textContent = "Écouter la gamme"),
    );
    $("gPlay").textContent = "Arrêter";
  });
  keyable("fret", (e) => {
    const i = e.target.closest("[data-n]")?.dataset.n;
    if (i) {
      const x = G[g].notes[i];
      note(OPEN[x[0]] + x[1]);
    }
  });
}

if (premium)
  $("mT").onclick = (e) => {
    const i = e.target.dataset.m;
    if (i)
      play(
        MODES[i]
          .split(" ")
          .map((d) => 48 + [0, 2, 4, 5, 7, 9, 11][d.at(-1) - 1] + (d[0] === "♭" ? -1 : d[0] === "♯" ? 1 : 0))
          .concat(60),
        0.38,
        () => {},
      );
  };

/* ---------- accordeur ---------- */
$("gauge").innerHTML = gauge(null);
$("strs").innerHTML = OPEN.map(
  (m, i) =>
    `<button data-i="${i}" aria-label="Écouter la corde ${6 - i}, ${SN[i]}"><b>${SN[i]}</b><small>${SL[i]}, ${6 - i}</small><small>${Math.round(hz(m))} Hz</small></button>`,
).join("");
const lit = (k) => [...$("strs").children].forEach((b, i) => b.classList.toggle("now", i === k));
$("strs").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const i = +b.dataset.i;
  halt();
  stopSeq();
  lit(i);
  note(OPEN[i], 0, 0.6);
};
/* hauteur : différence normalisée (YIN) */
function pitch(x, sr) {
  let r = 0;
  for (const v of x) r += v * v;
  if (Math.sqrt(r / x.length) < 0.006) return 0;
  const W = x.length >> 1,
    M = Math.min(W - 1, Math.floor(sr / 60)),
    m0 = Math.floor(sr / 420),
    d = new Float32Array(M + 1);
  let c = 0;
  d[0] = 1;
  for (let t = 1; t <= M; t++) {
    let s = 0;
    for (let i = 0; i < W; i += 2) {
      const q = x[i] - x[i + t];
      s += q * q;
    }
    c += s;
    d[t] = (s * t) / (c || 1);
  }
  for (let t = m0; t < M; t++)
    if (d[t] < 0.15) {
      while (t + 1 < M && d[t + 1] < d[t]) t++;
      const a = d[t - 1],
        b = d[t],
        e = d[t + 1],
        q = a + e - 2 * b;
      return sr / (t + (q ? (a - e) / (2 * q) : 0));
    }
  return 0;
}
let live = null;
function micOff(m) {
  if (live) {
    cancelAnimationFrame(live.id);
    live.st.getTracks().forEach((t) => t.stop());
    live.src.disconnect();
    live = null;
  }
  $("mic").textContent = "Activer le micro";
  $("gauge").innerHTML = gauge(null);
  lit(-1);
  if (m) $("tMsg").textContent = m;
}
on("mic", async () => {
  if (live) return micOff("Micro coupé.");
  halt();
  stopSeq();
  const a = audio();
  $("mic").disabled = true;
  $("tMsg").textContent = "Autorisez le micro pour continuer.";
  let st;
  try {
    st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  } catch (e) {
    $("tMsg").textContent =
      e?.name === "NotFoundError"
        ? "Aucun micro trouvé. Accordez à l’oreille : touchez une corde et ajustez jusqu’à entendre la même note."
        : "Le micro n’est pas disponible ici. S’il vient d’être autorisé, réessayez. Sinon, touchez une corde et accordez à l’oreille.";
    return;
  } finally {
    $("mic").disabled = false;
  }
  if ($("v-accordeur").hidden) {
    st.getTracks().forEach((t) => t.stop());
    $("tMsg").textContent = "Micro coupé.";
    return;
  }
  const src = a.createMediaStreamSource(st),
    an = a.createAnalyser();
  an.fftSize = 4096;
  src.connect(an);
  const buf = new Float32Array(4096);
  live = { st, src };
  let h = [],
    seen = 0,
    lt = 0,
    msg = "";
  $("mic").textContent = "Couper le micro";
  $("tMsg").textContent = "Micro actif. Jouez une corde à vide.";
  const loop = (t) => {
    if (!live) return;
    live.id = requestAnimationFrame(loop);
    if (t - lt < 70) return;
    lt = t;
    an.getFloatTimeDomainData(buf);
    const f = pitch(buf, a.sampleRate);
    if (!f) {
      if (seen && t - seen > 2500) {
        seen = 0;
        h = [];
        $("gauge").innerHTML = gauge(null);
        lit(-1);
        $("tMsg").textContent = msg = "Jouez une corde à vide.";
      }
      return;
    }
    seen = t;
    const m = 69 + 12 * Math.log2(f / 440);
    if (h.length && Math.abs(h.at(-1) - m) > 1) h = [];
    h.push(m);
    h = h.slice(-5);
    const q = [...h].sort((x, y) => x - y)[h.length >> 1];
    let k = 0;
    OPEN.forEach((o, i) => {
      if (Math.abs(o - q) < Math.abs(OPEN[k] - q)) k = i;
    });
    const c = Math.round((q - OPEN[k]) * 100);
    $("gauge").innerHTML = gauge(c);
    lit(k);
    const s =
      `Corde de ${SN[k]}${k === 0 ? " grave" : k === 5 ? " aigu" : ""} : ` +
      (Math.abs(c) <= 5 ? "juste." : c < 0 ? "trop basse, tendez la corde." : "trop haute, détendez la corde.");
    if (s !== msg) $("tMsg").textContent = msg = s;
  };
  live.id = requestAnimationFrame(loop);
});

/* ---------- partitions ---------- */
let VFp = null;
const vex = () =>
  (VFp ??= new Promise((ok, no) => {
    const e = document.createElement("script");
    e.src = "/lib/vexflow.js";
    e.onload = () => ok(Vex.Flow);
    e.onerror = () => {
      VFp = null;
      e.remove();
      no();
    };
    document.head.append(e);
  }));
const svgEl = (nom, attributs, texte) => {
  const e = document.createElementNS("http://www.w3.org/2000/svg", nom);
  for (const [k, v] of Object.entries(attributs)) e.setAttribute(k, v);
  if (texte) e.textContent = texte;
  return e;
};
/* Au-dessus d'une mesure, une pastille par voix : pleine si elle chante, vide si elle se tait, entourées ensemble si la mélodie est la même. */
function pastilles({ noms, sigles }, { groupes, muettes }, x, y, place, nouveau) {
  const g = svgEl("g", { class: "chanteurs" }),
    phrase = [...groupes.map((q) => (q.length > 1 ? "Même mélodie : " : "") + q.map((k) => noms[k]).join(" + ")), ...muettes.map((k) => `${noms[k]} se tait`)];
  g.append(svgEl("title", {}, phrase.join(" ; ")));
  for (const q of [...groupes, ...muettes.map((k) => [k])]) {
    if (q !== groupes[0] && q.length > 1) x += 4;
    if (q.length > 1) g.append(svgEl("rect", { x: x - 3, y: y - 3, width: q.length * 18 + 4, height: 22, rx: 11, class: "meme" }));
    for (const k of q) {
      const p = svgEl("g", { class: `pastille v${k % 4}${muettes.includes(k) ? " muette" : ""}` });
      p.append(svgEl("circle", { cx: x + 8, cy: y + 8, r: 7.5 }), svgEl("text", { x: x + 8, y: y + 12, "text-anchor": "middle" }, sigles[k]));
      g.append(p);
      x += 18;
    }
    x += q.length > 1 ? 7 : 3;
  }
  const dire = noms.length < 2 || muettes.length || !nouveau ? "" : groupes.length === 1 ? "Même voix" : "Tous";
  if (dire && place > x + dire.length * 7.5) g.append(svgEl("text", { x: x + 2, y: y + 12.5, class: "dire" }, dire));
  return g;
}
/* Les huit trous d'une flûte à bec, du pouce au petit doigt. */
function trous(doigte, x, y) {
  const g = svgEl("g", {});
  if (!doigte) g.append(svgEl("text", { x, y: y + 30, "text-anchor": "middle", style: "font:600 14px Figtree,sans-serif;stroke:none" }, "–"));
  else
    [...doigte].forEach((c, i) => {
      const cy = y + i * 8.6 + (i ? 4 : 0);
      g.append(svgEl("circle", { cx: x, cy, r: 3.6, class: c === "1" ? "trou" : "trou vide" }));
      if (c === "m") g.append(svgEl("path", { d: `M${x} ${cy - 3.6}a3.6 3.6 0 0 0 0 7.2z`, class: "trou" }));
    });
  return g;
}
/* choisir : appelée avec le numéro de la note touchée. alertes : mesures à signaler. chanteurs : { noms, sigles, mesures }. inst : voir monture(). */
async function engrave(box, bars, key, time, names, { choisir, alertes, chanteurs, inst = monture("guitare", bars) } = {}) {
  box = $(box);
  if (box.clientWidth < 216) return [];
  // Une mesure trop chargée pour l'écran garde des notes lisibles : la partition défile alors sur le côté.
  const w = Math.max(box.clientWidth - 16, 90 + Math.max(0, ...bars.map((b) => 28 + b.reduce((s, n) => s + Math.max(names ? 27 : 23, ...(n.p ?? []).map((t) => t.length * 7.6 + 6)), 0))));
  let V;
  try {
    V = await vex();
  } catch {
    box.textContent = "La partition n’a pas pu se charger. Vérifiez votre connexion, puis rouvrez cet écran.";
    return [];
  }
  box.textContent = "";
  const R = new V.Renderer(box, V.Renderer.Backends.SVG),
    x = R.getContext(),
    head = 90,
    haut = chanteurs ? 28 : 0,
    couplets = nbCouplets(bars),
    police = document.createElement("canvas").getContext("2d");
  police.font = "500 14px Figtree, sans-serif";
  const largeurs = new Map(bars.flat().map((n) => [n, Math.max(0, ...(n.p ?? []).map((t) => police.measureText(t).width + 13))])),
    place = (n) => Math.max(names ? 37 : 33, largeurs.get(n)),
    need = (b) => Math.max(chanteurs ? 24 + chanteurs.noms.length * 23 : 0, 28 + b.reduce((s, n) => s + place(n), 0));
  const lines = [];
  let L = null,
    u = 0;
  for (const b of bars) {
    if (!L || u + need(b) > w) {
      L = [];
      lines.push(L);
      u = head;
    }
    L.push(b);
    u += need(b);
  }
  // Sous la portée : une tablature, les trous de la flûte, ou rien quand le nom des notes suffit.
  const guitare = inst.id === "guitare",
    tablature = guitare || !!inst.cordes,
    lignes = guitare ? 6 : (inst.cordes?.length ?? 6),
    dessous = tablature ? (lignes - 6) * 13 : inst.trous ? 0 : -72,
    lh = (names ? 262 : 246) + haut + dessous + couplets * 21;
  R.resize(w, lines.length * lh);
  let id = 0,
    prev = null;
  const els = [];
  const libre = time === "libre",
    [bt, un] = libre ? [4, 4] : time.split("/").map(Number),
    sousTitres = [],
    paroles = [],
    largeur = (t) => police.measureText(t).width;
  lines.forEach((ln, li) => {
    const sum = ln.reduce((q, b) => q + need(b), 0),
      fill = Math.min(li === lines.length - 1 && lines.length > 1 ? 1.25 : 9, (w - head - 2) / sum);
    let px = 0;
    ln.forEach((b, bi) => {
      const bw = need(b) * fill + (bi ? 0 : head),
        y = li * lh + 18 + haut,
        st = new V.Stave(px, y, bw, { space_above_staff_ln: 4 }),
        tb = new V.TabStave(px, y + (names ? 128 : 112) + couplets * 21, bw, { space_above_staff_ln: 2, num_lines: lignes });
      px += bw;
      if (!bi) {
        st.addClef("treble", "default", inst.clef).addKeySignature(key);
        if (guitare) tb.addClef("tab");
        if (!li && !libre) st.addTimeSignature(time);
      }
      if (b === bars.at(-1)) {
        st.setEndBarType(V.Barline.type.END);
        tb.setEndBarType(V.Barline.type.END);
      }
      st.setContext(x).draw();
      tb.setContext(x);
      if (tablature) tb.draw();
      const nx = Math.max(st.getNoteStartX(), tb.getNoteStartX());
      st.setNoteStartX(nx);
      tb.setNoteStartX(nx);
      if (!bi && tablature) new V.StaveConnector(st, tb).setType(V.StaveConnector.type.SINGLE_LEFT).setContext(x).draw();
      const A = [],
        B = [];
      b.forEach((n, k) => {
        const l = largeurs.get(n);
        const D = ({ e: "8", s: "16" }[n.d] ?? n.d) + (n.dot ? "d" : ""),
          was = k ? b[k - 1].tie : prev?.tie;
        const a = new V.StaveNote({ keys: [n.key || "b/4"], duration: D + (n.key ? "" : "r"), auto_stem: true });
        if (n.dot) V.Dot.buildAndAttach([a], { all: true });
        if (n.c) a.addModifier(new V.ChordSymbol().setFontSize(15).addText(n.c.replace(/b/g, "♭").replace("#", "♯")).setHorizontal("left"));
        if (l > 26) {
          // Réserve la place de la syllabe sans la dessiner : les notes s'écartent d'autant.
          const vide = new V.Annotation("").setVerticalJustification(V.Annotation.VerticalJustify.BOTTOM);
          vide.setWidth(l);
          vide.getWidth = () => l;
          vide.draw = () => vide.setRendered();
          a.addModifier(vide);
        }
        const ou = !n.key || was ? null : guitare ? { str: 6 - n.s, fret: n.f } : ((q) => (q ? { str: q.corde + 1, fret: q.texte } : { str: 1, fret: "–" }))(tablature && inst.marque(n));
        const t = ou ? new V.TabNote({ positions: [ou], duration: D }) : new V.GhostNote({ duration: D });
        if (n.dot && t.addModifier && !(n.key && !was)) V.Dot.buildAndAttach([t]);
        n.el = a;
        n.tb = t;
        n.id = id++;
        A.push(a);
        B.push(t);
        if (n.partie) sousTitres.push([n, y]);
      });
      if (chanteurs) {
        const i = bars.indexOf(b),
          m = chanteurs.mesures[i],
          etat = (q) => q && JSON.stringify(q);
        if (m) box.querySelector("svg").append(pastilles(chanteurs, m, px - bw + 6, y - 34, px, !i || !bi || etat(m) !== etat(chanteurs.mesures[i - 1])));
      }
      if (alertes?.has(bars.indexOf(b))) {
        const q = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        for (const [k, v] of Object.entries({ x: px - bw + 3, y: y + 30, width: bw - 6, height: 60, rx: 4, class: "alerte" })) q.setAttribute(k, v);
        box.querySelector("svg").prepend(q);
      }
      const triolets = [];
      for (let k = 0; k + 2 < b.length; k++)
        if (b[k].tri && b[k + 1].tri && b[k + 2].tri) {
          triolets.push(new V.Tuplet(A.slice(k, k + 3), { bracketed: false, ratioed: false }));
          new V.Tuplet(B.slice(k, k + 3));
          k += 2;
        }
      const mk = (q) => new V.Voice({ num_beats: bt, beat_value: un }).setMode(V.Voice.Mode.SOFT).addTickables(q),
        v1 = mk(A),
        v2 = mk(B);
      V.Accidental.applyAccidentals([v1], key);
      const beams = V.Beam.generateBeams(A, { groups: [un === 8 ? new V.Fraction(3, 8) : new V.Fraction(1, 4)] });
      new V.Formatter()
        .joinVoices([v1])
        .joinVoices([v2])
        .format([v1, v2], Math.max(40, px - nx - 22));
      v1.draw(x, st);
      if (tablature) v2.draw(x, tb);
      beams.forEach((q) => q.setContext(x).draw());
      triolets.forEach((q) => q.setContext(x).draw());
      b.forEach((n, k) => {
        const p = k ? b[k - 1] : prev;
        if (p?.tie) {
          const same = !(li && !bi && !k);
          if (same) new V.StaveTie({ first_note: p.el, last_note: n.el, first_indices: [0], last_indices: [0] }).setContext(x).draw();
          else {
            new V.StaveTie({ first_note: p.el, first_indices: [0] }).setContext(x).draw();
            new V.StaveTie({ last_note: n.el, last_indices: [0] }).setContext(x).draw();
          }
        }
        const g = [n.el.getSVGElement(), n.key && tablature && n.tb.getSVGElement?.()].filter(Boolean);
        if (inst.trous && n.key && !p?.tie) {
          const t = trous(trousDe(inst.joue(n)), n.el.getAbsoluteX() + 6, y + (names ? 150 : 134) + couplets * 21);
          box.querySelector("svg").append(t);
          g.push(t);
        }
        els[n.id] = g;
        if (names && n.key) {
          const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
          t.setAttribute("x", n.el.getAbsoluteX() + 6);
          t.setAttribute("y", y + 137);
          t.setAttribute("text-anchor", "middle");
          t.setAttribute("style", "font:600 12.5px Figtree,sans-serif;stroke:none");
          t.textContent = nomNote(n);
          box.querySelector("svg").append(t);
          g.push(t);
        }
        (n.key ? (n.p ?? []) : []).forEach((s, c) => {
          if (!s) return;
          const suite = s.endsWith("-"),
            t = svgEl("text", { x: n.el.getAbsoluteX() + 6, y: y + (names ? 158 : 139) + c * 21, "text-anchor": "middle", class: "parole" }, suite ? s.slice(0, -1) : s);
          box.querySelector("svg").append(t);
          g.push(t);
          const l = largeur(suite ? s.slice(0, -1) : s) / 2;
          paroles.push({ c, li, y: y + (names ? 158 : 139) + c * 21, a: n.el.getAbsoluteX() + 6 - l, b: n.el.getAbsoluteX() + 6 + l, suite });
        });
        if (!n.key && choisir) {
          g[0]?.classList.add("hit");
          g[0]?.addEventListener("click", () => choisir(n.id));
        }
        if (n.key)
          g.forEach((e) => {
            e.classList.add("hit");
            e.addEventListener("click", () => {
              choisir?.(n.id);
              if (!seq) {
                audio();
                if (guitare) note(n.m);
                else sonner(inst.id, inst.joue(n));
              }
            });
          });
      });
      prev = b.at(-1);
    });
  });
  const svg = box.querySelector("svg");
  svg.dataset.ligne = lh;
  // Le tiret d'un mot qui continue, au milieu entre ses deux syllabes.
  paroles.forEach((p, i) => {
    if (!p.suite) return;
    const q = paroles.slice(i + 1).find((q) => q.c === p.c),
      x = q && q.li === p.li ? Math.max(p.b + 3, (p.b + q.a) / 2) : p.b + 6;
    // Deux syllabes serrées se lisent comme un seul mot, sans tiret.
    if (!q || q.li !== p.li || q.a - p.b > 6) svg.append(svgEl("text", { x, y: p.y, "text-anchor": "middle", class: "parole" }, "-"));
  });
  for (const [n, y] of sousTitres) {
    const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
    t.setAttribute("x", Math.max(4, n.el.getAbsoluteX() - 6));
    t.setAttribute("y", y - 3);
    t.setAttribute("style", "font:italic 700 13px Figtree,sans-serif;stroke:none");
    t.textContent = n.partie;
    svg.append(t);
  }
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", tablature ? "Partition et tablature" : inst.trous ? "Partition et doigtés de flûte" : "Partition");
  return els;
}
let song = get("song", ""),
  bars = [],
  els = [],
  job = 0;
/* ---- volets : réglages, correction et fiche restent fermés tant qu'on n'en a pas besoin ---- */
const boutonDe = (id) => document.querySelector(`.volet[aria-controls="${id}"]`);
const ouvert = (id) => !$(id).hidden;
function volet(id, oui) {
  $(id).hidden = !oui;
  boutonDe(id).setAttribute("aria-expanded", oui);
  $(id).dispatchEvent(new Event("volet"));
}
document.addEventListener("click", (e) => {
  const id = e.target.closest(".volet")?.getAttribute("aria-controls");
  if (!id) return;
  const oui = !ouvert(id);
  // Un seul volet à la fois, pour garder la partition sous les yeux.
  for (const b of e.target.closest("section").querySelectorAll(".volet")) volet(b.getAttribute("aria-controls"), false);
  volet(id, oui);
});
/* ---- instrument : un seul réglage pour les deux écrans de partitions ---- */
let instrument = INSTRUMENTS[get("instrument")] ? get("instrument") : "guitare";
for (const i of ["sInst", "dInst"]) {
  $(i).innerHTML = Object.entries(INSTRUMENTS).map(([k, x]) => `<option value="${k}">${x.nom}</option>`).join(""); // prettier-ignore
  $(i).value = instrument;
  $(i).onchange = (e) => {
    stopSeq();
    put("instrument", (instrument = e.target.value));
    for (const j of ["sInst", "dInst"]) $(j).value = instrument;
    if (i === "sInst") drawScore();
    else dechiffrer.changerInstrument();
  };
}
/* Charge les sons d'un morceau. Rend false si l'on est passé à autre chose entre-temps. */
let chargement = null;
async function sonsPrets(bouton, id, hauteurs) {
  if (!INSTRUMENTS[id].sons) return true;
  const moi = (chargement = {});
  audio();
  bouton.textContent = "Chargement…";
  try {
    await preparerSons(id, hauteurs);
  } finally {
    bouton.textContent = "Écouter";
  }
  return moi === chargement && !seq;
}
const light = (i) => {
  document.querySelectorAll("#score .now").forEach((e) => e.classList.remove("now"));
  if (i < 0 || !els[i]) return;
  els[i].forEach((e) => e.classList.add("now"));
  const r = els[i][0]?.getBoundingClientRect();
  if (r && (r.top < 130 || r.bottom > innerHeight - 190))
    scrollBy({ top: r.top - 190, behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
};
async function drawScore() {
  const me = ++job,
    s = SONGS[song],
    b = lire(s.partition),
    m = monture(instrument, b);
  const e = await engrave("score", b, s.tonalite, s.mesure, $("sNames").checked, { inst: m });
  if (me === job) {
    $("sInstTexte").textContent = m.texte ?? "";
    preparerSons(m.id, b.flat().filter((n) => n.m != null).map(m.joue)).catch(() => {}); // prettier-ignore
    bars = b;
    els = e;
  }
}
function drawSongs() {
  if (!SONGS[song]) song = Object.keys(SONGS)[0];
  const s = SONGS[song],
    cs = accordsDe(lire(s.partition));
  $("sPlay").dataset.morceau = song;
  $("sName").textContent = s.titre;
  $("sInfo").textContent = `${s.auteur}. ${s.niveau}, ${s.mesure === "libre" ? "rythme libre" : "mesure à " + s.mesure}.` + (cs.length ? ` Accords : ${cs.join(", ")}.` : "");
  $("sDone").checked = fait.has(song);
  $("songs").innerHTML = liste("morceau")
    .map((c) =>
      c.verrouille
        ? `<button class="ferme" data-offre="${c.titre}">${c.titre}${LOCK}<small>${c.niveau}, avec Premium</small></button>`
        : `<button data-k="${c.id}" aria-pressed="${c.id === song}">${c.titre}<small>${c.niveau}${fait.has(c.id) ? ", appris" : ""}</small></button>`,
    )
    .join("");
}
$("songs").onclick = (e) => {
  const k = e.target.closest("button")?.dataset.k;
  if (!k) return;
  stopSeq();
  song = k;
  put("song", k);
  drawSongs();
  drawScore();
  scrollTo({ top: 0 });
};
$("sDone").onchange = (e) => marquer(song, e.target.checked, drawSongs);
$("sImprimer").onclick = async () => {
  const s = SONGS[song],
    b = lire(s.partition);
  stopSeq();
  $("sImprimer").disabled = true;
  $("sImprimerMsg").textContent = "";
  try {
    await imprimer([{ titre: s.titre, credits: s.auteur, graver: (id) => engrave(id, b, s.tonalite, s.mesure, $("sNames").checked, { inst: monture(instrument, b) }) }], s.titre);
  } catch (e) {
    $("sImprimerMsg").textContent = e.message;
  }
  $("sImprimer").disabled = false;
};
$("sNames").onchange = () => {
  stopSeq();
  drawScore();
};
$("sSpeed").onchange = $("sChord").onchange = () => stopSeq();
/* inst : instrument, la guitare par défaut. autres : mélodies des autres voix, plus douces, recalées au début de chaque mesure. hauteur : rend la note à jouer.
   chant : place de la voix entre gauche et droite, pour une voix humaine au lieu de la guitare. */
function jouerMorceau(bars, tempo, { sons, repere, fin, boucle, autres = [], hauteur = (n) => n.m, chant, inst }) {
  const q = 60 / tempo,
    ev = [];
  let t = 0,
    last = null,
    i = 0;
  for (const n of bars.flat()) {
    const d = duree(n) * q,
      tied = last?.tie;
    if (tied) last.d += d;
    const e = { t, d, i: i++, chant, inst, c: sons && n.c ? sons(n.c) : null, m: tied || n.m == null ? null : hauteur(n) };
    ev.push(e);
    last = tied ? Object.assign(last, { tie: n.tie }) : Object.assign(e, { tie: n.tie });
    t += d;
  }
  const total = t,
    debuts = [];
  t = 0;
  for (const b of bars) {
    debuts.push(t);
    for (const n of b) t += duree(n) * q;
  }
  for (const v of autres) {
    let avant = null;
    v.bars.slice(0, bars.length).forEach((b, k) => {
      let u = debuts[k];
      for (const n of b) {
        const d = duree(n) * q;
        if (avant?.tie) avant.d += d;
        else if (n.m != null) ev.push((avant = { t: u, d, m: v.hauteur(n), chant: v.chant, inst, v: v.chant == null ? 0.34 : 0.5 }));
        if (n.m == null) avant = null;
        else avant.tie = n.tie;
        u += d;
      }
    });
  }
  playEv(ev, total, repere, fin, boucle);
}
on("sPlay", async () => {
  if (seq) return stopSeq();
  const s = SONGS[song],
    b = bars.length ? bars : lire(s.partition),
    m = monture(instrument, b);
  try {
    if (!(await sonsPrets($("sPlay"), m.id, b.flat().filter((n) => n.m != null).map(m.joue))) || song !== $("sPlay").dataset.morceau || m.id !== instrument || $("v-partitions").hidden) return; // prettier-ignore
  } catch {
    volet("sReglages", true);
    return void ($("sInstTexte").textContent = "Le son de cet instrument n’a pas pu se charger. Vérifiez la connexion, puis réessayez.");
  }
  volet("sReglages", false);
  jouerMorceau(b, s.tempo * $("sSpeed").value, {
    hauteur: m.joue,
    inst: m.id === "guitare" ? undefined : m.id,
    sons: $("sChord").checked ? (c) => s.sons?.[c] ?? sonsDe(c) : null,
    repere: light,
    fin: () => ($("sPlay").textContent = "Écouter"),
    boucle: () => $("sLoop").checked,
  });
  $("sPlay").textContent = "Arrêter";
});
const EN = { Do: "C", Ré: "D", Mi: "E", Fa: "F", Sol: "G", La: "A", Si: "B" };
const gBars = () => {
  const ns = G[g].notes;
  const t = ns.map((n) => {
    const m = OPEN[n[0]] + n[1],
      b = n[2].replace("♯", "");
    return `${EN[b]}${n[2].endsWith("♯") ? "#" : ""}${Math.floor(m / 12)}q@${n[0]}.${n[1]}`;
  });
  return lire(t.slice(0, 4).join(" ") + "|" + t.slice(4).join(" "));
};
const drawGS = () => engrave("gScore", gBars(), G[g].tonalite, "4/4", true);
/* toutes les notes */
let fil = "nat",
  goal = null,
  score = 0,
  tries = 0,
  found = null;
const shown = (s, f) => {
  const n = nm(OPEN[s] + f);
  return goal != null ? found === s + "." + f : fil === "all" || (fil === "nat" ? !n.endsWith("♯") : n === fil);
};
function drawNeck() {
  const fx = (f) => (f === 0 ? 92 : 120 + f * 88 - 44),
    y = (s) => 50 + (5 - s) * 36;
  let h = `<svg viewBox="-28 0 1216 270" role="group" aria-label="Manche, cases 0 à 12"><rect x="118" y="32" width="1066" height="216" fill="var(--wood)"/><rect x="118" y="238" width="1066" height="10" fill="var(--wood2)"/><rect x="113" y="30" width="9" height="220" rx="2" fill="#f4ecd9"/>`;
  for (const f of [3, 5, 7, 9]) h += `<circle cx="${fx(f)}" cy="140" r="9" fill="#e9e4d6" opacity=".6"/>`;
  h += `<circle cx="${fx(12)}" cy="104" r="9" fill="#e9e4d6" opacity=".6"/><circle cx="${fx(12)}" cy="176" r="9" fill="#e9e4d6" opacity=".6"/>`;
  for (let f = 0; f <= 12; f++)
    h +=
      (f ? `<rect x="${118 + f * 88}" y="32" width="4" height="216" fill="#d6d3cc"/>` : "") +
      `<text x="${fx(f)}" y="20" text-anchor="middle" font-size="16" fill="var(--ink)">${f || "à vide"}</text>`;
  OPEN.forEach((o, i) => {
    h += `<text x="-26" y="${y(i) + 5}" font-size="16" fill="var(--ink)">${SN[i]}${i === 0 ? " grave" : i === 5 ? " aigu" : ""}</text><line x1="120" x2="1184" y1="${y(i)}" y2="${y(i)}" stroke="${i < 3 ? "#d9b36c" : "#e8e8e6"}" stroke-width="${3.4 - i * 0.45}"/>`;
    for (let f = 0; f <= 12; f++) {
      const n = nm(o + f),
        v = shown(i, f);
      h += `<g role="button" tabindex="${v || goal != null ? 0 : -1}" data-c="${i}.${f}" aria-label="Corde de ${SN[i]}, ${f ? "case " + f : "à vide"}${v ? ", " + n : ""}"><rect x="${fx(f) - (f ? 42 : 22)}" y="${y(i) - 18}" width="${f ? 84 : 44}" height="36" fill="transparent"/>${v ? `<circle cx="${fx(f)}" cy="${y(i)}" r="17" fill="${n.endsWith("♯") ? "#9bd3de" : "#fff"}" ${f ? "" : 'stroke="var(--ink)"'}/><text x="${fx(f)}" y="${y(i) + 5}" text-anchor="middle" font-size="${n.length > 3 ? 12 : 14}" font-weight="600" fill="#21120e">${n}</text>` : ""}</g>`;
    }
  });
  $("nNeck").innerHTML = h + "</svg>";
  $("nPick").innerHTML = [
    ["nat", "Notes simples"],
    ["all", "Avec les dièses"],
    ...["Do", "Ré", "Mi", "Fa", "Sol", "La", "Si"].map((n) => [n, n]),
  ]
    .map(([k, t]) => `<button data-k="${k}" aria-pressed="${goal == null && k === fil}">${t}</button>`)
    .join("");
}
let staffJob = 0;
async function staff(m) {
  const V = await vex().catch(() => null),
    me = ++staffJob,
    box = $("nStaff");
  if (!V || !m || box.clientWidth < 120) return;
  if (me !== staffJob) return;
  box.textContent = "";
  const n = nm(m),
    R = new V.Renderer(box, V.Renderer.Backends.SVG);
  R.resize(220, 170);
  const x = R.getContext(),
    st = new V.Stave(4, 22, 205);
  st.addClef("treble", "default", "8vb").setContext(x).draw();
  const b = n.replace("♯", ""),
    a = new V.StaveNote({ keys: [EN[b].toLowerCase() + (b !== n ? "#" : "") + "/" + Math.floor(m / 12)], duration: "q", auto_stem: true });
  if (b !== n) a.addModifier(new V.Accidental("#"));
  V.Formatter.FormatAndDraw(x, st, [a]);
}
const ask = () => {
  let n;
  do n = NF[[0, 2, 4, 5, 7, 9, 11][(Math.random() * 7) | 0]];
  while (n === goal);
  goal = n;
  found = null;
  drawNeck();
};
keyable("nNeck", (e) => {
  const c = e.target.closest("[data-c]")?.dataset.c;
  if (!c) return;
  const [i, f] = c.split(".").map(Number),
    m = OPEN[i] + f,
    n = nm(m);
  audio();
  note(m);
  staff(m);
  const where = `Corde de ${SN[i]}${i === 0 ? " grave" : i === 5 ? " aigu" : ""}, ${f ? "case " + f : "à vide"} : ${n} (${n.replace(/^\D+?(?=♯|$)/, (q) => EN[q])}).`;
  if (goal == null) {
    $("nMsg").textContent = where;
    return;
  }
  tries++;
  if (n === goal) {
    score++;
    found = c;
    const g0 = goal;
    drawNeck();
    $("nMsg").textContent = `Oui, c’est bien ${g0}. Score : ${score} sur ${tries}.`;
    setTimeout(() => {
      if (goal === g0 && found === c) {
        ask();
        $("nMsg").textContent = `Trouvez un ${goal}. Score : ${score} sur ${tries}.`;
      }
    }, 1300);
  } else $("nMsg").textContent = `Ici c’est ${n}. Cherchez encore un ${goal}. Score : ${score} sur ${tries}.`;
});
const endGame = () => {
  goal = found = null;
  $("nGame").textContent = "Jouer à trouver la note";
  $("nMsg").textContent = "Touchez une note pour l’entendre et la voir sur la portée.";
};
on("nGame", () => {
  if (!premium) return offre("Le jeu des notes du manche");
  if (goal != null) {
    endGame();
    return drawNeck();
  }
  score = tries = 0;
  ask();
  $("nGame").textContent = "Arrêter le jeu";
  $("nMsg").textContent = `Trouvez un ${goal} : touchez le bon endroit sur le manche.`;
});
$("nPick").onclick = (e) => {
  const k = e.target.dataset.k;
  if (k) {
    fil = k;
    endGame();
    drawNeck();
    $("nPick").querySelector(`[data-k="${k}"]`).focus();
  }
};
endGame();
drawSongs();
drawNeck();
let rw = innerWidth,
  rz = null;
addEventListener("resize", () => {
  if (innerWidth === rw) return;
  rw = innerWidth;
  clearTimeout(rz);
  rz = setTimeout(() => {
    stopSeq();
    scores();
  }, 250);
});
function scores() {
  if (view === "partitions") {
    drawScore();
    staff(48);
  }
  if (view === "gammes" && premium) drawGS();
  if (view === "dechiffrer") dechiffrer.dessiner();
}

/* ---------- déchiffrer ses partitions ---------- */
const dechiffrer = monterDechiffrer({ engrave, jouerMorceau, stopSeq, enLecture: () => !!seq, envoyer, note, audio, contexte, instrument: () => instrument, sonsPrets, volet, ouvert });

/* ---------- guide ---------- */
document.querySelectorAll("[data-tab]").forEach((e) => (e.innerHTML = tabHtml(e.dataset.tab)));
{
  const body =
    "M196 96C170 58 118 38 74 50C28 62 12 104 14 140C16 180 36 226 80 232C124 238 166 218 196 184C214 166 240 176 262 186C292 196 306 170 306 140C306 110 292 84 262 94C240 104 214 114 196 96Z";
  let s = `<svg viewBox="0 0 640 280" role="img" aria-label="Guitare folk couchée : chevalet, corps, manche, frettes, case, tête et mécaniques"><path d="${body}" fill="#8a3d1c" transform="translate(0 7)"/><path d="${body}" fill="#e9a955" stroke="#5a2413" stroke-width="5"/><circle cx="214" cy="140" r="33" fill="#5a2413"/><circle cx="214" cy="140" r="26" fill="#21120e"/><rect x="86" y="108" width="16" height="64" rx="4" fill="#35170f"/><path d="M236 122H540V158H236Z" fill="#4a2419"/><path d="M236 150H540V158H236Z" fill="#35170f"/>`;
  for (let i = 0, x = 540; i < 13; i++) {
    x -= 30 * 0.944 ** i;
    s += `<rect x="${x}" y="122" width="2.5" height="36" fill="#d6d3cc"/>`;
  }
  s +=
    '<rect x="538" y="120" width="6" height="40" fill="#f4ecd9"/><path d="M544 122L560 112H626Q634 140 626 168H560L544 158Z" fill="#6d3418"/>';
  for (const x of [572, 592, 612])
    s += `<rect x="${x}" y="98" width="7" height="14" rx="3" fill="#c9c5bb"/><rect x="${x}" y="168" width="7" height="14" rx="3" fill="#c9c5bb"/>`;
  for (let i = 0; i < 6; i++)
    s += `<line x1="94" x2="${572 + (i % 3) * 20}" y1="${127 + i * 5.2}" y2="${127 + i * 5.2}" stroke="#f0e6cf" stroke-width="1.3"/>`;
  for (const [t, x, y, l] of [
    ["chevalet", 94, 268, "M94 176V250"],
    ["corps", 150, 28, "M150 34V62"],
    ["manche", 400, 28, "M400 34V118"],
    ["frette", 449, 268, "M449 160V250"],
    ["case 1", 525, 268, "M525 160V250"],
    ["tête", 610, 268, "M610 186V250"],
    ["mécaniques", 586, 74, "M596 80V94"],
  ])
    s += `<path d="${l}" stroke="var(--ink)" stroke-width="2"/><text x="${x}" y="${y}" text-anchor="middle" font-size="19" font-weight="600" fill="var(--ink)">${t}</text>`;
  $("gtr").innerHTML = s + "</svg>";
}

/* ---------- navigation ---------- */
const V = [
  ["seance", "Séance", "M12 4a8 8 0 100 16 8 8 0 000-16M12 8v4l3 2"],
  ["accords", "Accords", "M5 4h14v16H5zM5 9h14M5 14h14M10 4v16M14 4v16"],
  ["rythme", "Rythme", "M8 4h8l3 16H5zM12 16l5-10"],
  ["gammes", "Gammes", "M9 18V5l10-2v12M9 18a3 2 0 11-6 0 3 2 0 016 0M19 15a3 2 0 11-6 0 3 2 0 016 0"],
  ["partitions", "Partitions", "M4 7h16M4 11h16M4 15h16M4 19h16M9 17V4l6-1v12"],
  ["dechiffrer", "Déchiffrer", "M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M7 10h10M7 14h6M15.5 14.5a2 1.5 0 103 0 2 1.5 0 10-3 0"],
  ["instruments", "Jouer", "M4 5h16v14H4zM9.500 5v14M14.500 5v14M8 5v8h3V5M13 5v8h3V5"],
  ["accordeur", "Accorder", "M3 17a9 9 0 0118 0M12 17l3-7"],
  ["guide", "Guide", "M12 6c-2-2-5-2-8-2v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2zM12 6v14"],
];
$("nav").innerHTML = V.map(
  (v) =>
    `<a href="#${v[0]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${v[2]}"/></svg>${v[1]}</a>`,
).join("");
const instruments = monterInstruments();
let view = "";
function route() {
  const h = location.hash.slice(1),
    v = V.some((x) => x[0] === h) ? h : "seance";
  if (v === view) return;
  if (view) {
    stopSeq();
    if (run?.jam) halt();
    if (cT) stopChg();
    if (live) micOff("Micro coupé.");
  }
  view = v;
  V.forEach((x) => {
    $("v-" + x[0]).hidden = x[0] !== v;
  });
  document
    .querySelectorAll("#nav a")
    .forEach((a) => (a.hash === "#" + v ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  scrollTo(0, 0);
  if (v === "instruments") instruments.ouvrir();
  else instruments.fermer();
  scores();
}
addEventListener("hashchange", route);
addEventListener("pagehide", () => {
  flush();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && live) micOff("Micro coupé.");
});
$("chargement").remove();
setChord(Object.keys(CH)[0]);
drawR();
drawG();
drawSeance();
drawBest();
resetChg();
ui();
route();
/* jouer compte comme de l'activité : pas de déconnexion pendant un exercice, même sans toucher l'écran */
setInterval(() => {
  if (timer || run || seq || live || cT) dispatchEvent(new Event("guitare:activite"));
}, 20_000);
