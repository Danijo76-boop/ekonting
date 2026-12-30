// Son d'une corde pincée (Karplus-Strong), calculé dans le navigateur : aucun fichier audio à télécharger.
let ac = null,
  out;
const bufs = {};
export function audio() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createDynamicsCompressor();
    out.connect(ac.destination);
  }
  if (ac.state !== "running") ac.resume().catch(() => {});
  return ac;
}
/* Où brancher un son : le compresseur commun évite la saturation. */
export const sortie = () => out;
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);
export function pluck(sr, f, sec = 2.6) {
  const N = Math.round(sr / f - 0.5),
    L = Math.floor(sr * sec),
    o = new Float32Array(L);
  let p = 0;
  for (let i = 0; i < N; i++) {
    p = 0.5 * p + 0.5 * (Math.random() * 2 - 1);
    o[i] = p;
  }
  let m = 0;
  for (let i = 0; i < N; i++) m += o[i] / N;
  for (let i = 0; i < N; i++) o[i] -= m;
  const k = Math.exp(-6.9 / (f * 3.2));
  for (let i = N; i < L; i++) o[i] = k * 0.5 * (o[i - N] + (i > N ? o[i - N - 1] : 0));
  for (let i = 0, F = sr * 0.1; i < F; i++) o[L - 1 - i] *= i / F;
  return [o, (f * (N + 0.5)) / sr];
}
export const note = (m, t = 0, v = 0.5) => pincer(m, t, v);
/* vers : où envoyer le son, la sortie commune par défaut. */
export function pincer(m, t, v, vers) {
  const a = audio();
  if (!bufs[m]) {
    const [d, r] = pluck(a.sampleRate, hz(m));
    const b = a.createBuffer(1, d.length, a.sampleRate);
    b.copyToChannel(d, 0);
    bufs[m] = [b, r];
  }
  const s = a.createBufferSource(),
    g = a.createGain();
  s.buffer = bufs[m][0];
  s.playbackRate.value = bufs[m][1];
  g.gain.value = v;
  s.connect(g).connect(vers || out);
  s.start(t || a.currentTime);
  return g;
}

// Contexte audio, ou null tant qu'aucun son n'a été joué.
export const contexte = () => ac;
