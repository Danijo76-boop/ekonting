// Voix humaine : notes tenues d'un vrai chœur (public/audio/chant), prolongées et articulées dans le navigateur.
import { audio, sortie } from "./son.js";

const BAS = 38,
  HAUT = 83,
  PAS = 3,
  // Écart mesuré de chaque enregistrement avec la note juste, en centièmes de demi-ton.
  ECART = [-29, -26, -5, -16, -34, -26, -24, -10, -22, -14, 3, 1, -24, -4, -13, -13];
/* Enregistrement le plus proche d'une hauteur chantée (numéro MIDI). */
export const source = (m) => Math.min(HAUT, Math.max(BAS, BAS + Math.round((m - BAS) / PAS) * PAS));
const prets = new Map();

/* Une boucle sans raccord audible : la fin se fond dans ce qui précède le début de la boucle. */
export function boucler(x, sr) {
  const debut = Math.floor(sr * 1),
    fondu = Math.floor(sr * 0.5),
    fin = Math.min(x.length, Math.floor(sr * 2.95));
  let e = 0;
  for (let i = debut; i < fin; i++) e += x[i] * x[i];
  const gain = 0.1 / (Math.sqrt(e / (fin - debut)) || 1),
    o = new Float32Array(fin);
  for (let i = 0; i < fin; i++) o[i] = x[i] * gain;
  for (let i = 0; i < fondu; i++) {
    const p = ((i / fondu) * Math.PI) / 2,
      j = fin - fondu + i;
    o[j] = o[j] * Math.cos(p) + x[debut - fondu + i] * gain * Math.sin(p);
  }
  return { o, debut: debut / sr, fin: fin / sr };
}
async function charger(k, a) {
  const r = await fetch(`/audio/chant/${k}.mp3`);
  if (!r.ok) throw new Error("Voix introuvable");
  const b = await a.decodeAudioData(await r.arrayBuffer()),
    { o, debut, fin } = boucler(b.getChannelData(0), b.sampleRate),
    t = a.createBuffer(1, o.length, b.sampleRate);
  t.copyToChannel(o, 0);
  return { t, debut, fin };
}
/* Télécharge les voix nécessaires à ces hauteurs. */
export async function preparerChant(hauteurs, a = audio()) {
  await Promise.all(
    [...new Set(hauteurs.map(source))].filter((k) => !prets.has(k)).map(async (k) => prets.set(k, await charger(k, a))),
  );
}
/* Chante une note : m hauteur MIDI, t début, d durée en secondes, v force, cote place entre gauche (-1) et droite (1). */
export function chanter(m, t, d, v = 1, cote = 0, a = audio(), vers = sortie()) {
  const k = source(m),
    { t: tampon, debut, fin } = prets.get(k),
    s = a.createBufferSource(),
    f = a.createBiquadFilter(),
    env = a.createGain(),
    g = a.createGain();
  t = Math.max(t, a.currentTime);
  s.buffer = tampon;
  s.playbackRate.value = 2 ** ((m - k - ECART[(k - BAS) / PAS] / 100) / 12);
  s.loop = true;
  s.loopStart = debut;
  s.loopEnd = fin;
  // La bouche s'ouvre : son sourd puis clair.
  f.type = "lowpass";
  f.Q.value = 0.5;
  f.frequency.setValueAtTime(500, t);
  f.frequency.exponentialRampToValueAtTime(9000, t + 0.09);
  // Un léger creux sépare les syllabes, sans couper le souffle.
  const monte = Math.min(0.07, d * 0.4),
    lache = Math.max(t + monte, t + d - 0.03);
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(1, t + monte);
  if (d > 1) env.gain.linearRampToValueAtTime(1.15, t + d * 0.5);
  env.gain.setValueAtTime(d > 1 ? 1.15 : 1, lache);
  env.gain.setTargetAtTime(0, lache, 0.05);
  g.gain.value = v;
  s.connect(f).connect(env).connect(g);
  if (cote && a.createStereoPanner) {
    const p = a.createStereoPanner();
    p.pan.value = cote;
    g.connect(p).connect(vers);
  } else g.connect(vers);
  s.start(t, 0.3);
  s.stop(lache + 0.4);
  return g;
}
