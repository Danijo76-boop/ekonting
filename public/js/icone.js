// L'icône s'anime dans le navigateur à partir de la peinture : souffle, tête qui s'incline, paupières, rayons de l'auréole.
// Sans WebGL, ou si le visiteur a demandé moins d'animations, la peinture reste fixe.
const L = 826,
  H = 980;
const SOMMETS = "attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}";
const PEINTURE = `precision highp float;
varying vec2 v;
uniform sampler2D image;
uniform float t, clin;
uniform vec2 regard;
const vec2 T = vec2(${L}., ${H}.);
float dans(vec2 p, vec2 c, vec2 r, float bord) { return 1. - smoothstep(1., bord, length((p - c) / r)); }
vec2 tourner(vec2 p, vec2 c, float a) { p -= c; return c + vec2(cos(a) * p.x + sin(a) * p.y, cos(a) * p.y - sin(a) * p.x); }
void main() {
  vec2 p = v * T, q = p;
  float souffle = sin(t * 1.25);
  // La poitrine se soulève, les épaules et le livre suivent.
  float buste = smoothstep(540., 760., p.y) * dans(p, vec2(390., 860.), vec2(250., 260.), 1.5);
  q -= buste * vec2((p.x - 390.) * .011, -3.4) * souffle;
  float livre = dans(p, vec2(540., 850.), vec2(150., 130.), 1.7);
  q = mix(q, tourner(q, vec2(540., 980.), .011 * sin(t * .62 + 1.)), livre);
  // La tête s'incline autour du cou et suit un peu le visiteur.
  float tete = dans(p, vec2(372., 390.), vec2(140., 178.), 1.42);
  float angle = .028 * sin(t * .5) + .02 * regard.x;
  q = mix(q, tourner(q, vec2(372., 575.), angle), tete);
  float face = dans(p, vec2(372., 400.), vec2(60., 95.), 2.1);
  q -= face * vec2(4.5 * sin(t * .5 + .5) + 6. * regard.x, 2.5 * sin(t * .8) + 4. * regard.y);
  // La main du saint et sa croix.
  float croix = dans(p, vec2(640., 540.), vec2(55., 105.), 1.6);
  q = mix(q, tourner(q, vec2(680., 660.), .03 * sin(t * .8 + 2.)), croix);
  // Paupières : la peau du dessus descend sur l'œil.
  for (int i = 0; i < 2; i++) {
    vec2 o = i == 0 ? vec2(341., 361.) : vec2(404., 360.);
    float w = dans(q, o, vec2(17., 9.), 1.5);
    q.y -= w * clin * 15.;
  }
  vec3 c = texture2D(image, clamp(q / T, .002, .998)).rgb;
  float clair = dot(c, vec3(.3, .59, .11));
  // L'or de l'auréole rayonne autour de la tête ; la peinture sombre ne prend pas la lumière.
  vec2 r = p - vec2(376., 325.);
  float d = length(r), a = atan(r.y, r.x);
  float rayons = .5 + .5 * sin(a * 12. + t * .45);
  rayons = mix(rayons, .5 + .5 * sin(a * 19. - t * .3), .4);
  float pouls = .72 + .28 * sin(t * 1.25 - d * .012);
  float or_ = smoothstep(.3, .75, clair);
  float dedans = 1. - smoothstep(212., 236., d);
  float dehors = smoothstep(228., 250., d) * (1. - smoothstep(250., 470., d)) * smoothstep(720., 520., p.y);
  c += vec3(1., .72, .26) * or_ * dedans * (.1 + .5 * rayons * rayons) * pouls * .62;
  c += vec3(1., .74, .32) * dehors * rayons * rayons * (.1 + .3 * clair) * pouls;
  // Un reflet passe sur les ors, comme une bougie qu'on déplace.
  float onde = mod(t * 150., 2600.) - 300.;
  c += vec3(1., .82, .45) * or_ * .34 * exp(-pow((p.x + p.y * .45 - onde) / 70., 2.));
  c *= 1. + .022 * sin(t * 7.3) * sin(t * 3.1) + .02 * sin(t * 1.25);
  gl_FragColor = vec4(c, 1.);
}`;

function preparer(cadre) {
  const image = cadre.querySelector("img"),
    toile = cadre.querySelector("canvas"),
    bouton = cadre.querySelector("button"),
    g = toile.getContext("webgl", { antialias: false, alpha: false, preserveDrawingBuffer: false });
  if (!g) return;
  const nuance = (genre, source) => {
    const s = g.createShader(genre);
    g.shaderSource(s, source);
    g.compileShader(s);
    return s;
  };
  const prog = g.createProgram();
  g.attachShader(prog, nuance(g.VERTEX_SHADER, SOMMETS));
  g.attachShader(prog, nuance(g.FRAGMENT_SHADER, PEINTURE));
  g.linkProgram(prog);
  if (!g.getProgramParameter(prog, g.LINK_STATUS)) return;
  g.useProgram(prog);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
  g.enableVertexAttribArray(0);
  g.bindAttribLocation(prog, 0, "a");
  g.vertexAttribPointer(g.getAttribLocation(prog, "a"), 2, g.FLOAT, false, 0, 0);
  g.bindTexture(g.TEXTURE_2D, g.createTexture());
  g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, image);
  for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v); // prettier-ignore
  const u = Object.fromEntries(["t", "clin", "regard"].map((n) => [n, g.getUniformLocation(prog, n)]));

  let temps = 0,
    avant = 0,
    visible = false,
    marche = !matchMedia("(prefers-reduced-motion: reduce)").matches,
    tour = 0;
  const vers = [0, 0],
    regard = [0, 0];
  // Deux clins d'œil par cycle de onze secondes, le second presque aussitôt après le premier.
  const paupiere = () => Math.max(...[3.2, 8.6, 9.05].map((q) => Math.max(0, 1 - Math.abs((temps % 11) - q) / 0.17)));
  const peindre = (ms) => {
    tour = 0;
    temps += Math.min(0.05, (ms - avant) / 1000);
    avant = ms;
    for (const k of [0, 1]) regard[k] += (vers[k] - regard[k]) * 0.05;
    const c = paupiere();
    g.uniform1f(u.t, temps);
    g.uniform1f(u.clin, c * c * (3 - 2 * c));
    g.uniform2f(u.regard, ...regard);
    g.drawArrays(g.TRIANGLES, 0, 3);
    cadre.classList.add("anime");
    suivre();
  };
  function suivre() {
    if (marche && visible && !document.hidden && !tour) tour = requestAnimationFrame(peindre);
  }
  const libeller = () => (bouton.textContent = marche ? "Arrêter l’animation" : "Animer l’icône");
  bouton.hidden = false;
  libeller();
  bouton.onclick = () => {
    marche = !marche;
    if (!marche) {
      cancelAnimationFrame(tour);
      tour = 0;
    }
    libeller();
    suivre();
  };
  toile.addEventListener("webglcontextlost", () => {
    marche = false;
    cadre.classList.remove("anime");
    bouton.hidden = true;
  });
  document.addEventListener("visibilitychange", suivre);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    suivre();
  }).observe(cadre);
  if (matchMedia("(hover: hover)").matches)
    addEventListener(
      "pointermove",
      (e) => {
        if (!visible) return;
        const r = cadre.getBoundingClientRect();
        vers[0] = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / innerWidth));
        vers[1] = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height * 0.4) / innerHeight));
      },
      { passive: true },
    );
}

// Les cordes de l'ekonting vibrent chaque fois que l'instrument arrive à l'écran.
for (const instrument of document.querySelectorAll(".instrument"))
  new IntersectionObserver(([e]) => instrument.classList.toggle("vibre", e.isIntersecting), { threshold: 0.6 }).observe(instrument);

for (const cadre of document.querySelectorAll(".icone")) {
  const image = cadre.querySelector("img");
  image.decode().then(() => preparer(cadre), () => {});
}
