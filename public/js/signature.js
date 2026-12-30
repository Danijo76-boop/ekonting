// Signature tracée au doigt. Gardée comme une suite de traits « M12 30L14 32… » dans un cadre de 600 × 300 : jamais une image.
export const L = 600,
  H = 300,
  MAX_TRACE = 9000;
const FORME = /^(M\d{1,3} \d{1,3}(L\d{1,3} \d{1,3})*)+$/;
export const traceValide = (t) => typeof t === "string" && t.length <= MAX_TRACE && FORME.test(t) && traits(t).every((s) => s.every(([x, y]) => x <= L && y <= H));

/* « M1 2L3 4M5 6 » → [[[1, 2], [3, 4]], [[5, 6]]], et retour. */
export const traits = (t) => (t ? t.slice(1).split("M").map((s) => s.split("L").map((p) => p.split(" ").map(Number))) : []);
export const ecrireTraits = (l) => l.map((s) => "M" + s.map((p) => p.join(" ")).join("L")).join("");

/* Arrondit les angles : la ligne passe par le milieu de chaque segment. Un simple point reste un point. */
export function dessin(t) {
  return traits(t)
    .map((s) => {
      if (s.length < 3) return `M${s[0]}L${s.at(-1)}`;
      let d = `M${s[0]}`;
      for (let i = 1; i < s.length - 1; i++) {
        const [x, y] = s[i],
          fin = i === s.length - 2 ? s[i + 1] : [(x + s[i + 1][0]) / 2, (y + s[i + 1][1]) / 2];
        d += `Q${x} ${y} ${fin.join(" ")}`;
      }
      return d;
    })
    .join("");
}

/* La signature seule, sans le vide autour. */
export function image(t) {
  const p = traits(t).flat(),
    [x0, x1] = [Math.min(...p.map((q) => q[0])) - 5, Math.max(...p.map((q) => q[0])) + 5],
    [y0, y1] = [Math.min(...p.map((q) => q[1])) - 5, Math.max(...p.map((q) => q[1])) + 5];
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"),
    c = document.createElementNS("http://www.w3.org/2000/svg", "path");
  s.setAttribute("viewBox", `${x0} ${y0} ${x1 - x0} ${y1 - y0}`);
  s.setAttribute("role", "img");
  s.setAttribute("aria-label", "Signature à la main");
  // Même échelle pour toutes, sans dépasser 90 pixels de haut.
  s.style.width = `${Math.round((x1 - x0) * Math.min(0.45, 90 / (y1 - y0)))}px`;
  c.setAttribute("d", dessin(t));
  s.append(c);
  return s;
}

/* Le cadre où l'on signe. changer(trace) est appelé à la fin de chaque trait. */
export function monterSignature({ cadre, annuler, effacer, changer }) {
  let liste = [],
    doigt = null;
  const trait = cadre.querySelector("path");
  const montrer = () => {
    trait.setAttribute("d", dessin(ecrireTraits(liste)));
    cadre.classList.toggle("vide", !liste.length);
    annuler.disabled = effacer.disabled = !liste.length;
  };
  const point = (e) => {
    const r = cadre.getBoundingClientRect(),
      dans = (v, max) => Math.min(max, Math.max(0, Math.round(v * max)));
    return [dans((e.clientX - r.left) / r.width, L), dans((e.clientY - r.top) / r.height, H)];
  };
  const finir = () => {
    doigt = null;
    // Trop de traits pour être gardés : le dernier est retiré.
    if (ecrireTraits(liste).length > MAX_TRACE) liste.pop();
    montrer();
    changer(ecrireTraits(liste));
  };
  cadre.addEventListener("pointerdown", (e) => {
    if (doigt !== null || e.button) return; // la paume posée à côté ne trace rien
    e.preventDefault();
    doigt = e.pointerId;
    cadre.setPointerCapture(doigt);
    liste.push([point(e)]);
    montrer();
  });
  cadre.addEventListener("pointermove", (e) => {
    if (e.pointerId !== doigt) return;
    const s = liste.at(-1),
      vus = e.getCoalescedEvents?.() ?? [];
    for (const q of vus.length ? vus : [e]) {
      const p = point(q),
        d = s.at(-1);
      if (Math.hypot(p[0] - d[0], p[1] - d[1]) >= 5) s.push(p);
    }
    montrer();
  });
  for (const n of ["pointerup", "pointercancel"]) cadre.addEventListener(n, (e) => e.pointerId === doigt && finir());
  annuler.onclick = () => (liste.pop(), finir());
  effacer.onclick = () => ((liste = []), finir());
  return {
    ouvrir(t) {
      liste = traits(t);
      doigt = null;
      montrer();
    },
    valeur: () => ecrireTraits(liste),
  };
}
