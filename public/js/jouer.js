// Écran « Instruments » : l'image de chaque instrument et une surface à toucher pour en jouer.
import { INSTRUMENTS, preparerSons, sonner } from "./instruments.js";
import { audio, contexte, note } from "./son.js";

const $ = (i) => document.getElementById(i);
const NOMS = ["Do", "Do♯", "Ré", "Ré♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"];
const nom = (m) => NOMS[m % 12],
  diese = (m) => nom(m).endsWith("♯");
const GUITARE = [["Mi aigu", 64], ["Si", 59], ["Sol", 55], ["Ré", 50], ["La", 45], ["Mi grave", 40]]; // prettier-ignore
/* Kora accordée en Fa majeur : onze cordes à la main gauche, dix à la main droite. */
export const KORA = [
  ["Main gauche", [41, 48, 50, 52, 55, 58, 62, 65, 69, 72, 76]],
  ["Main droite", [53, 57, 60, 64, 67, 70, 74, 77, 79, 81]],
];
const TEXTES = {
  guitare: "Six cordes pincées. Touchez une case du manche, ou glissez le doigt sur les cordes pour les gratter.",
  ukulele: "Petite guitare à quatre cordes, née à Hawaï. Touchez une case, ou glissez d’une corde à l’autre.",
  basse: "Quatre grosses cordes qui portent le groupe. Touchez une case du manche.",
  piano: "Touchez les touches, à plusieurs doigts si vous voulez.",
  violon: "Quatre cordes frottées par l’archet. Gardez le doigt posé : la note dure tant que vous appuyez.",
  flute: "On en joue avec le souffle, en bouchant les trous : elle ne peut pas se jouer sur un écran. Écoutez sa gamme.",
  kora: "Harpe-luth mandingue à vingt et une cordes, une calebasse pour caisse. Glissez le doigt d’une corde à l’autre.",
  balafon: "Lames de bois frappées, avec des calebasses qui font résonner chaque note. Touchez une lame.",
};
/* Joués au doigt sur l'écran : tous, sauf ceux où l'on souffle. */
export const jouable = (id) => !INSTRUMENTS[id].trous;

/* Les rangées de la surface de jeu : [{ nom, notes }]. large : un écran d'ordinateur. */
export function surface(id, large, octave = 0) {
  const { cordes, clavier } = INSTRUMENTS[id];
  if (id === "kora") return KORA.map(([n, notes]) => ({ nom: n, notes }));
  if (clavier) {
    const bas = 60 + 12 * octave - (large ? 12 : 0);
    return [{ notes: Array.from({ length: large ? 25 : 13 }, (_, i) => bas + i) }];
  }
  if (id === "balafon") {
    const bas = 60 + 12 * octave;
    return [{ notes: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24].slice(0, large ? 15 : 8).map((x) => bas + x) }];
  }
  const cases = id === "violon" ? (large ? 12 : 8) : large ? 13 : 6;
  return (cordes ?? GUITARE).map(([n, vide]) => ({ nom: n, notes: Array.from({ length: cases }, (_, i) => vide + i) }));
}

export function monterInstruments() {
  let id = "guitare",
    octave = 0,
    minuterie = [];
  const doigts = new Map(); // un doigt posé → { touche, g }
  // La kora est accordée en Fa : sa note noire s'écrit Si bémol.
  const ecrit = (m) => (id === "kora" && m % 12 === 10 ? "Si♭" : nom(m));
  const large = () => $("iJeu").clientWidth >= 700;

  $("iGalerie").innerHTML = Object.entries(INSTRUMENTS)
    .map(([k, x]) => `<button data-i="${k}" aria-pressed="false"><img src="/images/instruments/${k}.svg" alt="" width="600" height="400"><span>${x.nom}<small>${jouable(k) ? "À jouer" : "À écouter"}</small></span></button>`)
    .join("");

  const touche = (m, classe, texte, style = "") => `<button class="touche ${classe}" data-m="${m}" aria-label="${texte}"${style}><i>${ecrit(m)}</i></button>`;
  function dessiner() {
    const x = INSTRUMENTS[id],
      jeu = $("iJeu");
    lacher();
    $("iNom").textContent = x.nom;
    $("iTexte").textContent = TEXTES[id];
    $("iImage").src = `/images/instruments/${id}.svg`;
    $("iImage").alt = `Image : ${x.nom.toLowerCase()}`;
    for (const b of $("iGalerie").children) b.setAttribute("aria-pressed", b.dataset.i === id);
    $("iEcouter").textContent = "Écouter sa gamme";
    jeu.hidden = !jouable(id);
    $("iAide").hidden = !jouable(id);
    $("iOctaves").hidden = !(x.clavier || id === "balafon");
    $("iBas").disabled = octave <= -1;
    $("iHaut").disabled = octave >= 1;
    if (!jouable(id)) return;
    const r = surface(id, large(), octave),
      genre = x.clavier ? "touches" : id === "balafon" ? "lames" : id === "kora" ? "kora" : "frettes";
    jeu.className = `jeu ${genre} ${id}`;
    if (genre === "touches") {
      const blanches = r[0].notes.filter((m) => !diese(m)).length;
      let k = 0;
      jeu.innerHTML = r[0].notes.map((m) => (diese(m) ? touche(m, "noire", nom(m), ` data-x="${(k / blanches) * 100}"`) : (k++, touche(m, "blanche", nom(m))))).join("");
      for (const e of jeu.querySelectorAll(".noire")) {
        e.style.left = `${e.dataset.x}%`;
        e.style.width = `${62 / blanches}%`;
      }
    } else if (genre === "lames") {
      jeu.innerHTML = r[0].notes.map((m) => touche(m, "lame", nom(m))).join("");
      [...jeu.children].forEach((e, i, l) => (e.style.height = `${100 - (i / l.length) * 38}%`));
    } else if (genre === "kora") jeu.innerHTML = r.map((q) => `<div class="main"><b>${q.nom}</b><div class="cordes">${q.notes.map((m) => touche(m, "corde", `${q.nom}, ${ecrit(m)}`)).join("")}</div></div>`).join("");
    else {
      jeu.innerHTML = r.map((q, c) => `<div class="rang">${q.notes.map((m, f) => touche(m, f ? "case" : "case vide", `Corde de ${q.nom}, ${f ? (id === "violon" ? `${f} demi-tons` : `case ${f}`) : "à vide"}, ${nom(m)}`)).join("")}<span class="fil" data-c="${c}"></span></div>`).join("");
      for (const e of jeu.querySelectorAll(".fil")) e.style.height = `${1.5 + (+e.dataset.c * 3.5) / r.length}px`;
    }
    preparer(r.flatMap((q) => q.notes));
  }
  const preparer = (l) =>
    preparerSons(id, l).catch(() => {
      $("iNote").textContent = "Le son n’a pas pu se charger. Vérifiez la connexion, puis rechoisissez l’instrument.";
    });

  function jouer(e, tenir) {
    const m = +e.dataset.m;
    audio();
    const g = id === "guitare" ? note(m, 0, 0.6) : sonner(id, m, 0, tenir && INSTRUMENTS[id].tenu ? 8 : id === "kora" ? 1.6 : 1.1, 0.6);
    $("iNote").textContent = ecrit(m);
    e.classList.remove("joue");
    void e.offsetWidth; // relance l'animation
    e.classList.add("joue");
    return g;
  }
  const taire = (g) => {
    const t = contexte().currentTime;
    g.gain.cancelScheduledValues(t);
    g.gain.setTargetAtTime(0, t, 0.06);
  };
  /* Au violon, lever le doigt arrête la note. Les autres instruments résonnent. */
  const lever = (p) => {
    const d = doigts.get(p);
    doigts.delete(p);
    if (d?.g && INSTRUMENTS[id].tenu) taire(d.g);
  };
  function lacher() {
    minuterie.forEach((x) => (clearTimeout(x.t), x.g && taire(x.g)));
    minuterie = [];
    for (const p of [...doigts.keys()]) lever(p);
  }
  const sous = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest("#iJeu .touche");
  const jeu = $("iJeu");
  jeu.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    const t = sous(e);
    // Le doigt peut ensuite glisser d'une note à l'autre.
    if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
    doigts.set(e.pointerId, { t, g: t && jouer(t, true) });
  });
  addEventListener("pointermove", (e) => {
    const d = doigts.get(e.pointerId);
    if (!d) return;
    const t = sous(e);
    if (t === d.t) return;
    if (d.g && INSTRUMENTS[id].tenu) taire(d.g);
    doigts.set(e.pointerId, { t, g: t && jouer(t, true) });
  });
  for (const n of ["pointerup", "pointercancel"]) addEventListener(n, (e) => lever(e.pointerId));
  // Au clavier de l'ordinateur : Entrée ou Espace sur une touche choisie.
  jeu.addEventListener("click", (e) => {
    const t = e.target.closest(".touche");
    if (t && e.detail === 0) jouer(t);
  });
  jeu.addEventListener("contextmenu", (e) => e.preventDefault());

  $("iGalerie").onclick = (e) => {
    const k = e.target.closest("button")?.dataset.i;
    if (!k) return;
    id = k;
    octave = 0;
    $("iNote").textContent = "";
    dessiner();
    $("iNom").scrollIntoView({ block: "center" });
  };
  $("iBas").onclick = () => (octave--, dessiner());
  $("iHaut").onclick = () => (octave++, dessiner());
  $("iEcouter").onclick = async () => {
    if (minuterie.length) {
      lacher();
      return void ($("iEcouter").textContent = "Écouter sa gamme");
    }
    const moi = id,
      bas = { basse: 36, flute: 72, kora: 53 }[id] ?? 60,
      gamme = [0, 2, 4, 5, 7, 9, 11, 12].map((x) => bas + x);
    audio();
    await preparer(gamme);
    if (moi !== id || minuterie.length || $("v-instruments").hidden) return;
    $("iEcouter").textContent = "Arrêter";
    minuterie = gamme.map((m, i) => {
      const x = { t: 0, g: null };
      x.t = setTimeout(() => {
        $("iNote").textContent = ecrit(m);
        x.g = id === "guitare" ? note(m, 0, 0.6) : sonner(id, m, 0, 0.42, 0.6);
        const e = jeu.querySelector(`[data-m="${m}"]`);
        if (e && !jeu.hidden) {
          e.classList.remove("joue");
          void e.offsetWidth;
          e.classList.add("joue");
        }
      }, i * 430);
      return x;
    });
    minuterie.push({
      t: setTimeout(() => {
        minuterie = [];
        $("iEcouter").textContent = "Écouter sa gamme";
      }, gamme.length * 430),
    });
  };
  let etait = null;
  new ResizeObserver(() => {
    if ($("v-instruments").hidden || !jouable(id) || large() === etait) return;
    etait = large();
    dessiner();
  }).observe(jeu);
  return { ouvrir: dessiner, fermer: lacher };
}
