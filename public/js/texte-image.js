// Paroles d'une page : le texte d'un PDF s'il en contient, sinon une lecture de l'image par Tesseract. Tout se passe dans le navigateur.
import { motsLus } from "./paroles.js";

/* Mots du texte d'une page PDF, à l'échelle de l'image dessinée. */
export async function motsDuPdf(page, vue) {
  const { items } = await page.getTextContent(),
    [a, , , d, e, f] = vue.transform,
    mots = [];
  for (const it of items) {
    // Un texte tourné n'est pas une ligne de paroles.
    if (!it.str?.trim() || Math.abs(it.transform[1]) > 0.01) continue;
    const x = it.transform[4] * a + e,
      base = it.transform[5] * d + f,
      large = it.width * vue.scale,
      h = Math.abs(it.transform[3]) * vue.scale;
    for (const m of it.str.matchAll(/\S+/g)) {
      const x0 = x + (large * m.index) / it.str.length,
        x1 = x + (large * (m.index + m[0].length)) / it.str.length,
        avant = mots.at(-1);
      // Certains PDF écrivent lettre par lettre : les morceaux qui se touchent forment un seul mot.
      if (!m.index && avant && !avant.fin && Math.abs(avant.base - base) < 1 && x0 - avant.x1 < 0.08 * h && x0 > avant.x0) Object.assign(avant, { t: avant.t + m[0], x1 });
      else mots.push({ t: m[0], x0, x1, base, y: base - 0.3 * h, h });
      mots.at(-1).fin = m.index + m[0].length < it.str.length;
    }
    if (it.hasEOL && mots.length) mots.at(-1).fin = true;
  }
  return mots;
}

let lecteur = null;
const preparer = () =>
  (lecteur ??= (async () => {
    const { createWorker } = (await import("/lib/tesseract/tesseract.esm.min.js")).default,
      w = await createWorker("fra", 1, {
        workerPath: "/lib/tesseract/worker.min.js",
        corePath: "/lib/tesseract/tesseract-core-simd-lstm.wasm.js",
        langPath: "/lib/tesseract",
        workerBlobURL: false,
        cacheMethod: "none",
      });
    await w.setParameters({ tessedit_pageseg_mode: "6", preserve_interword_spaces: "1" });
    return w;
  })().catch((e) => {
    lecteur = null;
    throw e;
  }));
/* Lit l'espace sous chaque portée. Rend les zones avec leurs mots. */
export async function lireZones(toile, zones) {
  const w = await preparer(),
    out = [];
  for (const z of zones) {
    const y0 = Math.round(z.y0 + 0.6 * z.d),
      y1 = Math.round(Math.min(toile.height, z.y1 - 0.6 * z.d, z.y0 + 16 * z.d)),
      x0 = Math.max(0, Math.round(z.x0) - 10),
      x1 = Math.min(toile.width, Math.round(z.x1) + 10);
    if (y1 - y0 < 2 * z.d || x1 - x0 < 10 * z.d) {
      out.push({ ...z, mots: [] });
      continue;
    }
    const t = document.createElement("canvas");
    t.width = x1 - x0;
    t.height = y1 - y0;
    t.getContext("2d").drawImage(toile, x0, y0, t.width, t.height, 0, 0, t.width, t.height);
    const { data } = await w.recognize(t, {}, { blocks: true, text: false });
    out.push({ ...z, mots: motsLus(data.blocks, x0, y0) });
    t.width = 0;
  }
  return out;
}
/* Libère la mémoire une fois la partition lue. */
export async function fermerLecteur() {
  const w = lecteur;
  lecteur = null;
  await (await w?.catch(() => null))?.terminate();
}
