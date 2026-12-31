// Lecture des images hors de l'écran principal : la page reste fluide pendant le calcul.
import { lirePage, lireVoix, melodie, retoucher, systemes, zonesParoles } from "./lecture.js";

let pages = [];
onmessage = ({ data: q }) => {
  try {
    if (q.type === "vider") pages = [];
    if (q.type === "page") {
      const p = lirePage({ w: q.w, h: q.h, data: new Uint8Array(q.data) });
      pages.push(p);
      const portees = Math.max(0, ...systemes(p).map((s) => s.length));
      return postMessage({ id: q.id, zones: zonesParoles(p), portees, coupee: p.coupee, notes: p.portees.reduce((s, x) => s + x.tetes.length, 0) });
    }
    if (q.type === "voix") {
      const voix = lireVoix(pages, q.choix).map((v) => ({ ...v, mesures: v.mesures.map((m) => ({ ...m, notes: m.notes.map(({ q: _q, ...n }) => n) })) }));
      return postMessage({ id: q.id, voix });
    }
    if (q.type === "melodie") {
      // Seules les données utiles repartent, pas les images.
      const mesures = retoucher(pages.flatMap((p, page) => melodie(p, q.choix).map((m) => ({ ...m, page })))).map((m) => ({ page: m.page, systeme: m.systeme, rang: m.rang, armure: m.armure, voix: m.voix, notes: m.notes.map(({ q: _q, ...n }) => n) }));
      return postMessage({ id: q.id, mesures });
    }
    postMessage({ id: q.id });
  } catch (e) {
    postMessage({ id: q.id, erreur: String(e?.message || e) });
  }
};
