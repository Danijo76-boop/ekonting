// Décoration d'une partition : images de l'élève, motifs, cadre et couleur du papier. Rien n'est jamais dessiné par-dessus les notes.
const $ = (i) => document.getElementById(i);
const MOTIFS = {
  fleur: ["Fleur", '<g><ellipse cx="50" cy="24" rx="14" ry="21"/><ellipse cx="50" cy="24" rx="14" ry="21" transform="rotate(72 50 50)"/><ellipse cx="50" cy="24" rx="14" ry="21" transform="rotate(144 50 50)"/><ellipse cx="50" cy="24" rx="14" ry="21" transform="rotate(216 50 50)"/><ellipse cx="50" cy="24" rx="14" ry="21" transform="rotate(288 50 50)"/></g><circle cx="50" cy="50" r="13" fill="#fff"/><circle cx="50" cy="50" r="8"/>'],
  feuille: ["Feuille", '<path d="M14 88C8 36 40 10 90 10C92 60 66 92 24 80L14 96L8 92Z"/><path d="M20 84C36 62 54 42 76 26" fill="none" stroke="#fff" stroke-width="4"/>'],
  etoile: ["Étoile", '<path d="M50 5L63 37L97 39L71 61L80 95L50 76L20 95L29 61L3 39L37 37Z"/>'],
  coeur: ["Cœur", '<path d="M50 90C10 60 4 42 8 28C14 8 40 8 50 28C60 8 86 8 92 28C96 42 90 60 50 90Z"/>'],
  note: ["Note", '<path d="M34 16L86 6V66a16 13 0 1 1-10-12V28L44 34V78a16 13 0 1 1-10-12Z"/>'],
  croix: ["Croix", '<path d="M42 4H58V30H84V46H58V96H42V46H16V30H42Z"/>'],
  colombe: ["Colombe", '<path d="M4 40L16 32C24 22 36 26 42 38C48 22 62 8 84 4C84 18 80 30 72 40C82 38 90 40 97 46C84 50 78 58 66 64C52 76 36 74 28 62C22 54 22 46 18 42Z"/><circle cx="20" cy="38" r="2.6" fill="#fff"/>'],
  bande: ["Bande tissée", '<path d="M0 36H100V64H0Z"/><path d="M0 36L12.500 50L0 64ZM12.500 50L25 36L37.500 50L25 64ZM37.500 50L50 36L62.500 50L50 64ZM62.500 50L75 36L87.500 50L75 64ZM100 36L87.500 50L100 64Z" fill="#fff" opacity=".55"/>'],
}; // prettier-ignore
const COULEURS = { "#a8123e": "Rouge", "#f4ad27": "Jaune", "#0b6b4c": "Vert", "#2f55a4": "Bleu", "#21120e": "Noir" };
const MAX_OBJETS = 12,
  MAX_IMAGE = 140_000,
  MAX_TOTAL = 850_000;
export const VIDE = { cadre: "aucun", papier: "blanc", place: "non", objets: [] };
const borne = (x, a, b) => Math.min(b, Math.max(a, x)),
  arrondi = (x) => Math.round(x * 1000) / 1000;
export const estVide = (d) => !d || (d.cadre === "aucun" && d.papier === "blanc" && d.place === "non" && !d.objets.length);

/* L'image ou le motif d'un objet, sans sa place. */
export function objetDecor(o, chargee) {
  const e = document.createElement("div");
  e.className = "objet";
  if (o.t === "image") {
    const im = new Image();
    im.onload = chargee;
    im.src = o.src;
    im.alt = "";
    im.draggable = false;
    e.append(im);
  } else {
    e.innerHTML = `<svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">${MOTIFS[o.n][1]}</svg>`;
    e.style.color = o.c;
  }
  e.firstElementChild.style.opacity = o.o;
  return e;
}

/* Réduit une photo pour qu'elle tienne dans la partition. */
async function reduire(fichier) {
  const image = await createImageBitmap(fichier);
  for (const cote of [900, 700, 520, 380, 260]) {
    const e = Math.min(1, cote / Math.max(image.width, image.height)),
      t = document.createElement("canvas"),
      c = t.getContext("2d");
    t.width = Math.max(1, Math.round(image.width * e));
    t.height = Math.max(1, Math.round(image.height * e));
    c.drawImage(image, 0, 0, t.width, t.height);
    let src = t.toDataURL("image/webp", 0.82);
    // Certains navigateurs n'écrivent pas le WebP et rendent un PNG : gardé seulement s'il est transparent.
    if (!src.startsWith("data:image/webp")) {
      const px = c.getImageData(0, 0, t.width, t.height).data;
      let transparent = false;
      for (let i = 3; i < px.length && !transparent; i += 4) transparent = px[i] < 250;
      if (!transparent) src = t.toDataURL("image/jpeg", 0.82);
    }
    if (src.length <= MAX_IMAGE) return src;
  }
  throw new Error("Image trop lourde.");
}

export function monterDecor({ modifier, dire, ouvert }) {
  let D = structuredClone(VIDE),
    choisi = -1;
  const feuille = $("dFeuille"),
    couche = $("dCouche");
  const zones = () => {
    const h = feuille.clientHeight,
      haut = $("dPlaceHaut").offsetHeight,
      bas = $("dPlaceBas").offsetHeight;
    return { haut: [0, haut], page: [haut, h - haut - bas], bas: [h - bas, bas] };
  };
  $("dMotifs").innerHTML = Object.entries(MOTIFS).map(([k, [n, s]]) => `<button data-motif="${k}" aria-label="${n}" title="${n}"><svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">${s}</svg></button>`).join(""); // prettier-ignore
  $("dCouleurs").innerHTML = Object.entries(COULEURS).map(([c, n]) => `<button data-couleur="${c}" aria-label="${n}" title="${n}"></button>`).join(""); // prettier-ignore
  for (const b of $("dCouleurs").children) b.style.background = b.dataset.couleur;

  /* Chaque objet garde sa place dans sa zone (au-dessus, sur la partition, au-dessous) : elle tient quand l'écran change. */
  function placer() {
    const z = zones();
    [...couche.children].forEach((e, i) => {
      const o = D.objets[i],
        [y, h] = z[o.z];
      e.style.left = `${o.x * 100}%`;
      e.style.top = `${y + o.y * h}px`;
      e.style.width = `${o.l * 100}%`;
      e.style.transform = `translate(-50%, -50%) rotate(${o.r}deg)`;
      e.firstElementChild.style.opacity = o.o;
    });
  }
  function dessiner() {
    feuille.dataset.cadre = D.cadre;
    feuille.dataset.papier = D.papier;
    $("dPlaceHaut").hidden = !["haut", "deux"].includes(D.place);
    $("dPlaceBas").hidden = !["bas", "deux"].includes(D.place);
    couche.replaceChildren(
      ...D.objets.map((o, i) => {
        const e = objetDecor(o, placer);
        e.dataset.o = i;
        e.classList.toggle("choisi", i === choisi);
        if (ouvert()) {
          e.tabIndex = 0;
          e.setAttribute("role", "button");
          e.setAttribute("aria-label", `${o.t === "image" ? "Image" : MOTIFS[o.n][0]} ${i + 1} : déplacer avec les flèches`);
          const p = document.createElement("span");
          p.className = "poignee";
          e.append(p);
        }
        return e;
      }),
    );
    placer();
    panneau();
  }
  function panneau() {
    const o = D.objets[choisi];
    $("dCadre").value = D.cadre;
    $("dPapier").value = D.papier;
    $("dPlace").value = D.place;
    $("dObjet").hidden = !o;
    $("dObjetAide").hidden = !!o || !D.objets.length;
    if (!o) return;
    $("dCouleurs").hidden = o.t === "image";
    $("dOpacite").value = 1 - o.o;
    for (const b of $("dCouleurs").children) b.setAttribute("aria-pressed", b.dataset.couleur === o.c);
  }
  const choisir = (i) => {
    choisi = i;
    [...couche.children].forEach((e, k) => e.classList.toggle("choisi", k === i));
    panneau();
  };
  const changer = () => {
    modifier();
    dessiner();
  };
  function ajouter(o) {
    if (D.objets.length >= MAX_OBJETS) return dire(`Une partition porte au plus ${MAX_OBJETS} images et motifs.`, true);
    // Sans place prévue, l'image s'installe sous la partition : elle ne gêne pas les notes.
    if (D.place === "non") D.place = "bas";
    const z = D.place === "haut" ? "haut" : "bas",
      n = D.objets.filter((q) => q.z === z).length;
    D.objets.push({ z, x: [0.5, 0.2, 0.8, 0.35, 0.65][n % 5], y: 0.5, r: 0, o: 1, ...o });
    choisi = D.objets.length - 1;
    changer();
    couche.lastElementChild.scrollIntoView({ block: "center" });
  }
  async function ajouterImages(fichiers) {
    for (const f of fichiers) {
      if (!f.type.startsWith("image/")) {
        dire("Choisissez une image : photo, dessin ou logo.", true);
        continue;
      }
      try {
        const src = await reduire(f);
        if (JSON.stringify(D).length + src.length > MAX_TOTAL) return dire("Cette partition porte déjà assez d’images. Supprimez-en une pour en ajouter.", true);
        ajouter({ t: "image", src, l: 0.26 });
        dire("");
      } catch {
        dire("Cette image n’a pas pu s’ouvrir. Essayez une photo JPEG ou PNG.", true);
      }
    }
  }
  $("dImage").onchange = async (e) => {
    await ajouterImages([...e.target.files]);
    e.target.value = "";
  };
  $("dMotifs").onclick = (e) => {
    const n = e.target.closest("button")?.dataset.motif;
    if (n) ajouter({ t: "motif", n, c: "#a8123e", l: n === "bande" ? 0.4 : 0.1 });
  };
  $("dCouleurs").onclick = (e) => {
    const c = e.target.closest("button")?.dataset.couleur;
    if (!c || !D.objets[choisi]) return;
    D.objets[choisi].c = c;
    changer();
  };
  $("dCadre").onchange = (e) => ((D.cadre = e.target.value), changer());
  $("dPapier").onchange = (e) => ((D.papier = e.target.value), changer());
  $("dPlace").onchange = (e) => {
    D.place = e.target.value;
    // Une zone qu'on retire rend ses images à la partition, au bord le plus proche.
    for (const o of D.objets) {
      if (o.z === "haut" && !["haut", "deux"].includes(D.place)) Object.assign(o, { z: "page", y: 0.08 });
      if (o.z === "bas" && !["bas", "deux"].includes(D.place)) Object.assign(o, { z: "page", y: 0.92 });
    }
    changer();
  };
  $("dOpacite").oninput = (e) => {
    if (!D.objets[choisi]) return;
    D.objets[choisi].o = arrondi(1 - e.target.value);
    modifier();
    placer();
  };
  const ACTIONS = {
    plus: (o) => (o.l = arrondi(borne(o.l * 1.2, 0.03, 1))),
    moins: (o) => (o.l = arrondi(borne(o.l / 1.2, 0.03, 1))),
    gauche: (o) => (o.r = (o.r - 15) % 360),
    droite: (o) => (o.r = (o.r + 15) % 360),
    enlever: () => {
      D.objets.splice(choisi, 1);
      choisi = -1;
    },
  };
  $("dObjet").addEventListener("click", (e) => {
    const a = e.target.closest("[data-deco]")?.dataset.deco;
    if (!a || !D.objets[choisi]) return;
    ACTIONS[a](D.objets[choisi]);
    changer();
  });

  /* ---- déplacer et agrandir au doigt ou à la souris ---- */
  let geste = null;
  function poser(o, cx, cy) {
    const l = feuille.clientWidth,
      h = feuille.clientHeight,
      z = zones();
    cx = borne(cx, 0, l);
    cy = borne(cy, 0, h);
    const n = Object.keys(z).find((k) => z[k][1] > 0 && cy >= z[k][0] && cy <= z[k][0] + z[k][1]) ?? "page";
    Object.assign(o, { z: n, x: arrondi(cx / l), y: arrondi(borne((cy - z[n][0]) / z[n][1], 0, 1)) });
  }
  const centre = (o) => {
    const [y, h] = zones()[o.z];
    return [o.x * feuille.clientWidth, y + o.y * h];
  };
  couche.addEventListener("pointerdown", (e) => {
    const el = e.target.closest(".objet");
    if (!el || !ouvert() || e.button) return;
    e.preventDefault();
    choisir(+el.dataset.o);
    el.focus({ preventScroll: true });
    const o = D.objets[choisi],
      [cx, cy] = centre(o);
    couche.setPointerCapture(e.pointerId);
    geste = { p: e.pointerId, o, x: e.clientX, y: e.clientY, cx, cy, l: o.l, taille: e.target.classList.contains("poignee") };
  });
  couche.addEventListener("pointermove", (e) => {
    if (geste?.p !== e.pointerId) return;
    const { o, x, y, cx, cy, l, taille } = geste;
    if (taille) {
      const r = couche.getBoundingClientRect(),
        loin = (a, b) => Math.hypot(a - r.left - cx, b - r.top - cy);
      o.l = arrondi(borne((l * loin(e.clientX, e.clientY)) / Math.max(8, loin(x, y)), 0.03, 1));
    } else poser(o, cx + e.clientX - x, cy + e.clientY - y);
    modifier();
    placer();
  });
  for (const n of ["pointerup", "pointercancel"]) couche.addEventListener(n, () => (geste = null));
  couche.addEventListener("keydown", (e) => {
    const o = D.objets[choisi],
      pas = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key];
    if (!o || !ouvert()) return;
    if (pas) {
      const [cx, cy] = centre(o);
      poser(o, cx + pas[0], cy + pas[1]);
      modifier();
      placer();
    } else if (e.key === "Delete" || e.key === "Backspace") {
      ACTIONS.enlever();
      changer();
    } else return;
    e.preventDefault();
  });
  couche.addEventListener("focusin", (e) => {
    const el = e.target.closest(".objet");
    if (el && +el.dataset.o !== choisi) choisir(+el.dataset.o);
  });
  new ResizeObserver(placer).observe(feuille);

  return {
    ouvrir(d) {
      D = structuredClone(d ?? VIDE);
      choisi = -1;
      dessiner();
    },
    /* Le volet « Décorer » s'ouvre ou se ferme : les images deviennent mobiles ou fixes. */
    basculer() {
      feuille.classList.toggle("decorer", ouvert());
      if (!ouvert()) choisi = -1;
      dessiner();
    },
    valeur: () => D,
    ajouterImages,
  };
}
