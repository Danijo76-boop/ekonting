// Manche de la page d'accueil : chaque corde sonne au passage du doigt ou de la souris (bouton enfoncé).
import { audio, note } from "./son.js";

const manche = document.getElementById("manche");
const cordes = [...manche.querySelectorAll("[data-note]")];

function jouer(corde, retard = 0) {
  note(+corde.dataset.note, audio().currentTime + 0.01 + retard, 0.45);
  corde.classList.remove("vibre");
  void corde.getBoundingClientRect(); // relance l'animation
  corde.classList.add("vibre");
  // La peau de la calebasse résonne avec la corde.
  manche.classList.toggle("resonne-a", !manche.classList.toggle("resonne-b"));
}

let derniere = null;
const sous = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-note]") ?? null;
manche.addEventListener("pointerdown", (e) => {
  derniere = sous(e);
  if (derniere) jouer(derniere);
});
addEventListener("pointermove", (e) => {
  if (!derniere || !e.buttons) return;
  const c = sous(e);
  if (!c || c === derniere) return;
  // Geste rapide : on joue aussi les cordes sautées entre deux positions.
  const [a, b] = [cordes.indexOf(derniere), cordes.indexOf(c)];
  const pas = Math.sign(b - a);
  for (let i = a + pas, n = 0; i !== b + pas; i += pas, n++) jouer(cordes[i], n * 0.015);
  derniere = c;
});
for (const fin of ["pointerup", "pointercancel"]) addEventListener(fin, () => (derniere = null));
manche.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  e.preventDefault();
  if (!e.repeat) jouer(e.target.closest("[data-note]"));
});
document.getElementById("gratter").addEventListener("click", () => [...cordes].reverse().forEach((c, i) => jouer(c, i * 0.035)));
