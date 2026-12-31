// Partition mise en page pour l'imprimante : feuille A4, une ligne de musique n'est jamais coupée. Le navigateur propose alors « Enregistrer en PDF ».
import { objetDecor } from "./decor.js";
import { image } from "./signature.js";

const LARGEUR = 916; // largeur de gravure, réduite à celle de la feuille : environ quatre lignes par page

const el = (nom, classe, texte) => {
  const e = document.createElement(nom);
  if (classe) e.className = classe;
  if (texte) e.textContent = texte;
  return e;
};

/* Découpe le dessin de la partition en un dessin par ligne de musique. */
function lignes(svg) {
  const h = +svg.dataset.ligne,
    l = svg.viewBox.baseVal.width || svg.width.baseVal.value,
    n = Math.max(1, Math.round((svg.viewBox.baseVal.height || svg.height.baseVal.value) / h)),
    r = Array.from({ length: n }, (_, i) => {
      const s = svg.cloneNode(false);
      for (const a of ["width", "height", "style", "id"]) s.removeAttribute(a);
      s.setAttribute("viewBox", `0 ${i * h} ${l} ${h}`);
      return s;
    });
  // Toutes les mesures d'abord, puis les déplacements : le navigateur ne recalcule la page qu'une fois.
  const ou = [...svg.children].map((e) => {
    const b = e.getBBox();
    return [e, Math.min(n - 1, Math.max(0, Math.floor((b.y + b.height / 2) / h)))];
  });
  for (const [e, i] of ou) r[i].append(e);
  return r;
}

let ranger = null;

/* pages : [{ titre, sousTitre, credits, signature, signatureTracee, decor, graver(id) }], une partition ou une voix par élément. */
export async function imprimer(pages, titre) {
  if (typeof window.print !== "function") throw new Error("Ce navigateur ne sait pas imprimer. Ouvrez Ekonting dans Chrome ou Safari.");
  ranger?.();
  const zone = el("div");
  zone.id = "impression";
  const banc = el("div", "banc paper");
  banc.id = "impressionBanc";
  banc.style.width = `${LARGEUR + 40}px`;
  zone.append(banc);
  document.body.append(zone);
  const avant = document.title;
  ranger = () => {
    zone.remove();
    document.documentElement.classList.remove("imprime");
    document.title = avant;
    ranger = null;
  };
  try {
    await document.fonts?.ready;
    for (const p of pages) {
      await p.graver(banc.id);
      const svg = banc.querySelector("svg");
      if (!svg) throw new Error("La partition n’a pas pu se dessiner. Vérifiez votre connexion, puis réessayez.");
      const f = el("article", "tirage"),
        d = p.decor,
        zones = { haut: el("div", "zone"), page: el("div", "zone"), bas: el("div", "zone") };
      if (d) {
        f.dataset.cadre = d.cadre;
        f.dataset.papier = d.papier;
      }
      const tete = el("header", "entete");
      tete.append(el("h2", "", p.titre));
      if (p.sousTitre) tete.append(el("p", "voixTirage", p.sousTitre));
      tete.append(el("p", "credits", p.credits));
      if (p.signature || p.signatureTracee) {
        const s = el("p", p.signatureTracee ? "signe tracee" : "signe");
        s.append(...(p.signatureTracee ? [image(p.signatureTracee)] : []), p.signature ?? "");
        tete.append(s);
      }
      zones.page.append(tete);
      for (const s of lignes(svg)) {
        const q = el("div", "paper ligne");
        q.append(s);
        zones.page.append(q);
      }
      banc.textContent = "";
      const libre = d?.place ?? "non";
      if (["haut", "deux"].includes(libre)) zones.haut.classList.add("libre");
      if (["bas", "deux"].includes(libre)) zones.bas.classList.add("libre");
      for (const o of d?.objets ?? []) {
        const e = objetDecor(o);
        Object.assign(e.style, { left: `${o.x * 100}%`, top: `${o.y * 100}%`, width: `${o.l * 100}%`, transform: `translate(-50%, -50%) rotate(${o.r}deg)` });
        zones[o.z].prepend(e);
      }
      f.append(zones.haut, zones.page, zones.bas);
      zone.append(f);
      const mention = document.querySelector(".appli")?.dataset.mention;
      if (mention) f.append(el("p", "mention", mention));
    }
    banc.remove();
    await Promise.all([...zone.querySelectorAll("img")].map((i) => i.decode().catch(() => {})));
  } catch (e) {
    ranger?.();
    throw e;
  }
  document.documentElement.classList.add("imprime");
  // Le titre de la page donne son nom au fichier PDF.
  document.title = titre.replace(/[\\/:*?"<>|]+/g, " ").trim() || "Partition";
  // Sur téléphone, l'aperçu reste ouvert après la fin de print() : la feuille n'est rangée qu'au geste suivant dans la page.
  setTimeout(() => {
    for (const n of ["pointerdown", "keydown"]) addEventListener(n, () => ranger?.(), { once: true, capture: true });
  }, 500);
  window.print();
}
