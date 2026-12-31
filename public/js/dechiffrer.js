// Écran « Déchiffrer » : lit une photo, un PDF ou un MusicXML, puis laisse corriger, écouter et enregistrer la partition.
// Les fichiers sont lus dans le navigateur : ils ne partent jamais vers le serveur.
import { preparerChant } from "./chant.js";
import { estVide, monterDecor } from "./decor.js";
import { imprimer } from "./impression.js";
import { chantables, copierParoles, COUPLETS_MAX, couperTexte, decaler, mettre, nbCouplets, poserLues, poserTexte, texteDe } from "./paroles.js";
import { fermerLecteur, lireZones, motsDuPdf } from "./texte-image.js";
import { image, monterSignature } from "./signature.js";
import { accordUkulele, INSTRUMENTS, monture, preparerSons, sonner } from "./instruments.js";
import {
  accordsDe,
  armureDe,
  calculer,
  capodastre,
  chantee,
  copierAccords,
  decouper,
  duree,
  depuisLecture,
  depuisMusicXML,
  depuisVoix,
  ensemble,
  ecrire,
  lire,
  MESURES,
  mesuresFausses,
  quiChante,
  sigles,
  nommer,
  nomNote,
  monter,
  ouvrirMxl,
  position,
  sonsDe,
  TONALITES,
  transposer,
  trouverAccords,
  voixMusicXML,
} from "./musique.js";

const $ = (i) => document.getElementById(i);
const FR = { C: "Do", D: "Ré", E: "Mi", F: "Fa", G: "Sol", A: "La", B: "Si" };
const joliNote = (pc, armure) => {
  const n = nommer(pc, armure);
  return FR[n[0]] + joli(n.slice(1));
};
const joli = (c) => c.replace(/b/g, "♭").replace("#", "♯");
/* Compositeur, auteur des paroles et arrangeur écrits dans un fichier MusicXML. */
const creditsXML = (doc) => {
  const lire = (...types) =>
    [...doc.querySelectorAll("identification > creator")]
      .filter((e) => types.includes(e.getAttribute("type")))
      .map((e) => e.textContent.trim().replace(/\s+/g, " "))
      .filter(Boolean)
      .join(", ")
      .slice(0, 100);
  return { compositeur: lire("composer"), auteur: lire("lyricist", "poet"), arrangeur: lire("arranger") };
};
const nomTonalite = (t) => `${FR[t[0]]}${t.includes("b") ? " bémol" : t.includes("#") ? " dièse" : ""} ${t.endsWith("m") ? "mineur" : "majeur"}`;
const LARGEUR = 2400,
  PAGES_MAX = 6;
const VIDE = "C5q Rq Rq Rq";

/* Petit schéma d'accord, avec le numéro de la première case quand il est plus haut sur le manche. */
export function diagramme(nom, p = position(nom)) {
  if (!p) return "";
  const cordes = p.cases.length,
    x = (i) => 26 + i * (70 / (cordes - 1)),
    y = (f) => 24 + (f - p.base + 0.5) * 17;
  let s = `<svg viewBox="0 0 112 104" role="img" aria-label="${joli(nom)} : ${p.cases.map((f) => (f < 0 ? "x" : f)).join(" ")}">`;
  for (let f = 0; f <= 4; f++) s += `<path d="M26 ${24 + f * 17}H96" stroke="currentColor" stroke-width="${f || p.base > 1 ? 1 : 4}"/>`;
  for (let i = 0; i < cordes; i++) s += `<path d="M${x(i)} 24V92" stroke="currentColor" stroke-width="1"/>`;
  if (p.base > 1) s += `<text x="16" y="${y(p.base) + 4}" text-anchor="end" font-size="12" font-weight="700" fill="currentColor">${p.base}</text>`;
  if (p.barre) {
    const i = p.cases.findIndex((f) => f === p.barre);
    s += `<path d="M${x(i)} ${y(p.barre)}H${x(p.cases.findLastIndex((f) => f === p.barre))}" stroke="currentColor" stroke-width="10" stroke-linecap="round"/>`;
  }
  p.cases.forEach((f, i) => {
    s +=
      f < 0
        ? `<path d="M${x(i) - 4} 10l8 8m0-8l-8 8" stroke="currentColor" stroke-width="1.6"/>`
        : f === 0
          ? `<circle cx="${x(i)}" cy="14" r="4" fill="none" stroke="currentColor" stroke-width="1.6"/>`
          : `<circle cx="${x(i)}" cy="${y(f)}" r="5.6" fill="currentColor"/>`;
  });
  return s + "</svg>";
}

export function monterDechiffrer({ engrave, jouerMorceau, stopSeq, enLecture, note, audio, instrument, sonsPrets, volet, ouvert }) {
  let mont = monture("guitare", []); // l'instrument choisi, adapté à la voix affichée
  let P = null, // partition ouverte : { id, titre, auteur, tonalite, mesure, tempo, voix: [{ nom, octave, bars }] }, plus les champs de FICHE
    v = 0, // voix affichée
    bars = [], // ses mesures, les mêmes que P.voix[v].bars
    choix = 0,
    passe = [],
    els = [],
    miennes = [],
    modifie = false,
    travail = 0,
    source = null; // image lue ou MusicXML, pour changer de portée sans relire le fichier

  const dire = (t, erreur) => {
    $("dMsg").textContent = t;
    $("dMsg").classList.toggle("erreur", !!erreur);
  };
  $("dTon").innerHTML = TONALITES.map((t) => `<option value="${t}">${nomTonalite(t)}</option>`).join("");
  $("dMesure").innerHTML = MESURES.map((m) => `<option value="${m}">${m === "libre" ? "Rythme libre" : m}</option>`).join("");

  /* ---- lecture des images, dans une tâche séparée ---- */
  let ecoute = null, // dernier appui sur « Écouter »
    tache = null,
    demandes = new Map(),
    num = 0;
  const demander = (q, transfert = []) =>
    new Promise((ok, non) => {
      if (!tache) {
        tache = new Worker("/js/lecture-tache.js", { type: "module" });
        tache.onmessage = ({ data }) => {
          const d = demandes.get(data.id);
          demandes.delete(data.id);
          if (data.erreur) d?.non(new Error(data.erreur));
          else d?.ok(data);
        };
        tache.onerror = () => {
          for (const d of demandes.values()) d.non(new Error("Lecture interrompue."));
          demandes = new Map();
          tache?.terminate();
          tache = null;
        };
      }
      demandes.set(++num, { ok, non });
      tache.postMessage({ ...q, id: num }, transfert);
    });
  function versGris(toile) {
    const { width: w, height: h } = toile,
      px = toile.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h).data,
      data = new Uint8Array(w * h);
    for (let i = 0, k = 0; i < data.length; i++, k += 4) data[i] = (px[k] * 77 + px[k + 1] * 150 + px[k + 2] * 29) >> 8;
    return { w, h, data: data.buffer };
  }
  const toileDe = (l, h, dessin) => {
    const t = document.createElement("canvas");
    t.width = Math.round(l);
    t.height = Math.round(h);
    const c = t.getContext("2d", { willReadFrequently: true });
    c.fillStyle = "#fff";
    c.fillRect(0, 0, t.width, t.height);
    c.imageSmoothingQuality = "high";
    return [t, dessin(c, t)];
  };
  /* Plusieurs images choisies ensemble forment une seule partition. */
  async function* pagesDe(fichiers) {
    if (fichiers.length === 1) return yield* pagesDuFichier(fichiers[0]);
    for (const [k, f] of fichiers.entries()) for await (const p of pagesDuFichier(f)) yield { ...p, i: k + 1, n: fichiers.length, total: fichiers.length };
  }
  async function* pagesDuFichier(fichier) {
    if (/\.pdf$/i.test(fichier.name) || fichier.type === "application/pdf") {
      const pdfjs = await import("/lib/pdfjs/pdf.min.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = "/lib/pdfjs/pdf.worker.min.mjs";
      const doc = await pdfjs.getDocument({ data: await fichier.arrayBuffer(), disableFontFace: true, isEvalSupported: false }).promise;
      const n = Math.min(doc.numPages, PAGES_MAX);
      for (let i = 1; i <= n; i++) {
        const page = await doc.getPage(i),
          brut = page.getViewport({ scale: 1 }),
          vue = page.getViewport({ scale: Math.min(LARGEUR / brut.width, 4200 / brut.height) });
        const [t, r] = toileDe(vue.width, vue.height, (c) => page.render({ canvasContext: c, viewport: vue }).promise);
        await r;
        yield { toile: t, i, n, total: doc.numPages, mots: await motsDuPdf(page, vue).catch(() => []) };
      }
      return;
    }
    const image = await createImageBitmap(fichier),
      e = Math.min(LARGEUR / image.width, 4200 / image.height);
    const [t] = toileDe(image.width * e, image.height * e, (c, t) => c.drawImage(image, 0, 0, t.width, t.height));
    yield { toile: t, i: 1, n: 1, total: 1 };
  }
  async function lireImages(fichiers, moi) {
    await demander({ type: "vider" });
    const vues = [],
      zones = [];
    let sansTexte = false,
      portees = 0,
      notes = 0,
      limite = 0,
      coupee = false;
    for await (const { toile, i, n, total, mots = [] } of pagesDe(fichiers)) {
      if (moi !== travail) return;
      dire(n > 1 ? `Lecture de la page ${i} sur ${n}…` : "Lecture des notes…");
      if (total > n) limite = total;
      const g = versGris(toile),
        r = await demander({ type: "page", ...g }, [g.data]);
      portees = Math.max(portees, r.portees);
      notes += r.notes;
      coupee ||= r.coupee;
      const [petit] = toileDe(1000, (1000 * toile.height) / toile.width, (c, t) => c.drawImage(toile, 0, 0, t.width, t.height));
      const page = vues.push(petit) - 1;
      // Les paroles se lisent en même temps que les notes. Si elles échouent, les notes restent.
      if (r.notes >= 4) {
        // Un PDF fait par un logiciel contient son texte ; une page numérisée est une simple image.
        if (mots.filter((m) => /\p{L}/u.test(m.t)).length >= 12) zones.push(...r.zones.map((z) => ({ ...z, page, mots })));
        else {
          dire(n > 1 ? `Lecture des paroles, page ${i} sur ${n}…` : "Lecture des paroles…");
          try {
            zones.push(...(await lireZones(toile, r.zones)).map((z) => ({ ...z, page })));
          } catch {
            sansTexte = true;
          }
        }
      }
      toile.width = 0;
    }
    fermerLecteur();
    if (moi !== travail) return;
    if (notes < 4) throw new Error("Aucune portée lisible. Reprenez la photo bien à plat, de près, sans ombre, ou choisissez le PDF d’origine.");
    source = { genre: "image", portees, vues, limite, coupee, zones, sansTexte };
    $("dVoix").value = "haute";
    await depuisSource(moi);
  }
  const cles = (a) => (a ? `${Math.abs(a)} ${a < 0 ? "bémol" : "dièse"}${Math.abs(a) > 1 ? "s" : ""} à la clé` : "rien à la clé");
  /* tonalite : choisie par l'élève quand l'armure a été mal lue ; les notes sont alors relues avec elle. */
  async function depuisSource(moi = travail, tonalite = null) {
    const seule = $("dPortee").value,
      rang = +seule || 0;
    let r;
    if (source.genre === "image" && seule === "") {
      const { voix } = await demander({ type: "voix", choix: { armure: tonalite && armureDe(tonalite) } });
      if (moi !== travail) return;
      source.voix = voix.length > 1;
      if (source.voix) {
        poserLues(voix, source.zones);
        r = depuisVoix(voix);
      }
    } else if (source.genre === "xml" && seule === "") {
      r = voixMusicXML(source.doc);
      source.voix = !!r;
    }
    if (r);
    else if (source.genre === "image") {
      const { mesures } = await demander({ type: "melodie", choix: { rang, basse: $("dVoix").value === "basse", armure: tonalite && armureDe(tonalite) } });
      if (moi !== travail) return;
      if (!mesures.length) throw new Error("Aucune note trouvée dans cette portée. Choisissez-en une autre.");
      poserLues([{ mesures }], source.zones);
      r = depuisLecture(mesures);
    } else r = depuisMusicXML(source.doc, rang);
    // Relire la même partition garde ce que l'élève a déjà écrit dans la fiche.
    const relue = P?.source === source,
      connus = relue ? { ...fiche(), id: P.id, decor: decor.valeur(), decorPret: P.decorPret, decorChange } : { titre: r.titre || source.titre, ...(source.genre === "xml" ? creditsXML(source.doc) : {}), ...derniereSignature() };
    ouvrir({ ...connus, tonalite: tonalite ?? r.tonalite, mesure: r.mesure, tempo: r.tempo ? Math.min(240, Math.max(30, Math.round(r.tempo))) : 80, voix: r.voix ?? [{ nom: "", octave: r.octave ?? 0, bars: r.bars }], source });
    if (!relue) volet("dFiche", true);
    modifie = true;
    const n = P.voix.reduce((s, x) => s + mesuresFausses(x.bars, P.mesure).size, 0),
      noms = P.voix.length > 1 ? ` Voix trouvées : ${P.voix.map((x) => x.nom).join(", ")}.` : "";
    const chantees = P.voix.some((x) => nbCouplets(x.bars));
    dire(
      (source.coupee ? "Une ligne coupée en bas de l’image n’a pas été lue. " : "") +
        (source.limite ? `Seules les ${PAGES_MAX} premières pages sur ${source.limite} ont été lues. ` : "") +
        (source.genre === "image"
          ? `Lecture terminée : ${nomTonalite(P.tonalite)}, ${cles(armureDe(P.tonalite))}. Si l’original en montre un autre nombre, changez la tonalité : les notes seront relues${n ? `. ${n} mesure${n > 1 ? "s" : ""} à vérifier, en jaune` : ""}.`
          : "Fichier ouvert.") +
        noms +
        (chantees ? " Les paroles sont sous les notes : relisez-les, puis corrigez-les dans « Paroles »." : source.sansTexte ? " Les paroles n’ont pas pu être lues. Écrivez-les dans « Paroles »." : ""),
    );
  }

  /* ---- fichiers ---- */
  async function ouvrirFichier(fichiers) {
    const [fichier] = fichiers,
      moi = ++travail,
      nom = fichier.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 100); // prettier-ignore
    stopSeq();
    dire("Ouverture du fichier…");
    $("dFichier").disabled = true;
    document.body.setAttribute("aria-busy", "true");
    $("dPortee").innerHTML = '<option value=""></option>';
    try {
      if (fichiers.reduce((s, f) => s + f.size, 0) > 40e6) throw new Error("Ce fichier dépasse 40 Mo.");
      if (fichiers.length > PAGES_MAX) throw new Error(`Choisissez ${PAGES_MAX} images au plus.`);
      if (fichiers.length > 1 && fichiers.some((f) => !f.type.startsWith("image/"))) throw new Error("Pour lire plusieurs fichiers ensemble, choisissez seulement des images.");
      if (/\.(xml|musicxml|mxl)$/i.test(fichier.name)) {
        const o = new Uint8Array(await fichier.arrayBuffer()),
          t = /\.mxl$/i.test(fichier.name) ? await ouvrirMxl(o) : new TextDecoder(o[0] === 0xfe ? "utf-16be" : o[0] === 0xff ? "utf-16le" : "utf-8").decode(o);
        const doc = new DOMParser().parseFromString(t, "text/xml");
        if (doc.querySelector("parsererror")) throw new Error("Ce fichier MusicXML est abîmé.");
        source = { genre: "xml", doc, titre: nom, portees: depuisMusicXML(doc).portees, vues: [] };
        await depuisSource(moi);
      } else if (/\.json$/i.test(fichier.name)) await importer(await fichier.text());
      else {
        await lireImages(fichiers, moi);
        if (P && P.source === source && !P.titre) {
          P.titre = $("dTitre").value = nom;
          entete();
        }
      }
    } catch (e) {
      if (moi === travail) dire(e?.message && /[a-zé] [a-zé]/i.test(e.message) && !/^[A-Z][a-z]+Error|source image|Invalid|decode/i.test(e.message) ? e.message : "Ce fichier n’a pas pu être lu. Formats acceptés : photo, PDF, MusicXML.", true);
    } finally {
      $("dFichier").disabled = false;
      $("dFichier").value = "";
      document.body.removeAttribute("aria-busy");
    }
  }
  /* Recueil Ekonting : { "ekonting": 1, "partitions": [...] } */
  async function importer(t) {
    let liste;
    try {
      liste = JSON.parse(t);
    } catch {}
    if (liste?.ekonting !== 1 || !Array.isArray(liste.partitions)) throw new Error("Ce fichier n’est pas un recueil Ekonting.");
    // La liste du compte doit être à jour, sinon un import fait dès l'ouverture de la page crée des doublons.
    await charger();
    let n = 0;
    for (const p of liste.partitions) {
      const partition = p.voix?.[0]?.partition ?? p.partition,
        deja = miennes.find((q) => q.titre === p.titre && q.partition === partition);
      if (deja && (deja.voix || !p.voix)) continue;
      // Déjà enregistrée sans ses autres voix : elles s'ajoutent à la même partition.
      const r = await envoyer("POST", { ...p, id: deja?.id });
      if (!r.ok) throw new Error(n ? `${n} partitions ajoutées, puis : ${r.erreur}` : r.erreur);
      n++;
    }
    await charger();
    dire(n ? `${n} partition${n > 1 ? "s ajoutées" : " ajoutée"} ou complétée${n > 1 ? "s" : ""} sur votre compte.` : "Ces partitions sont déjà sur votre compte.");
  }

  /* ---- compte ---- */
  async function envoyer(methode, corps, suite = "") {
    try {
      const r = await fetch("/api/partitions" + suite, { method: methode, headers: corps ? { "Content-Type": "application/json" } : undefined, body: corps ? JSON.stringify(corps) : undefined, cache: "no-store" });
      if (r.status === 401) {
        location.assign("/connexion?raison=inactivite&suite=/cours");
        return { ok: false, erreur: "Connexion requise." };
      }
      const c = await r.json().catch(() => ({}));
      return { ok: r.ok, ...c };
    } catch {
      return { ok: false, erreur: "Vérifiez votre connexion, puis réessayez." };
    }
  }
  async function charger() {
    const r = await envoyer("GET");
    if (r.ok) miennes = r.partitions;
    lister(r.ok ? "" : "Vos partitions n’ont pas pu se charger. " + r.erreur);
  }
  function lister(erreur) {
    const L = $("dListe");
    L.textContent = "";
    $("dVide").hidden = !erreur && miennes.length > 0;
    $("dVide").textContent = erreur || "Rien d’enregistré pour l’instant. Déchiffrez une partition, puis touchez « Enregistrer ».";
    for (const p of miennes) {
      const b = document.createElement("button"),
        s = document.createElement("small");
      b.textContent = p.titre;
      s.textContent = [p.compositeur || p.auteur, nomTonalite(p.tonalite), p.voix && `${p.voix.length} voix`].filter(Boolean).join(", ");
      b.append(s);
      b.setAttribute("aria-pressed", P?.id === p.id);
      b.onclick = () => {
        if (modifie && !confirm("La partition ouverte n’est pas enregistrée. L’abandonner ?")) return;
        travail++;
        source = null;
        ouvrir({ ...p, voix: (p.voix ?? [{ nom: "", octave: 0, partition: p.partition }]).map((x) => ({ nom: x.nom, octave: x.octave, bars: lire(x.partition) })) });
        dire("");
        $("dAtelier").scrollIntoView();
      };
      L.append(b);
    }
  }

  /* ---- fiche : titre, crédits et signature, affichés en tête de la partition ---- */
  const FICHE = [["titre", "dTitre"], ["compositeur", "dCompositeur"], ["auteur", "dAuteur"], ["arrangeur", "dArrangeur"], ["signature", "dSignature"]]; // prettier-ignore
  const fiche = () => ({ ...Object.fromEntries(FICHE.map(([k, i]) => [k, $(i).value.trim()])), signatureTracee: main.valeur() });
  const main = monterSignature({
    cadre: $("dSigner"),
    annuler: $("dSignerAnnuler"),
    effacer: $("dSignerEffacer"),
    changer() {
      modifie = true;
      entete();
    },
  });
  /* Une nouvelle partition reprend la dernière signature, écrite et tracée. */
  const derniereSignature = () => {
    const p = miennes.find((p) => p.signature || p.signatureTracee);
    return { signature: p?.signature ?? "", signatureTracee: p?.signatureTracee ?? "" };
  };
  const fermer = () => ["dReglages", "dParoles", "dOutils", "dFiche", "dDeco"].forEach((i) => volet(i, false));
  function entete() {
    const f = fiche();
    $("eTitre").textContent = f.titre || "Sans titre";
    $("eCredits").textContent = [f.compositeur && `Musique : ${f.compositeur}`, f.auteur && `Paroles : ${f.auteur}`, f.arrangeur && `Arrangement : ${f.arrangeur}`].filter(Boolean).join("\n");
    // La signature à la main, avec le nom écrit dessous.
    $("eSignature").classList.toggle("tracee", !!f.signatureTracee);
    $("eSignature").replaceChildren(...(f.signatureTracee ? [image(f.signatureTracee)] : []), f.signature);
  }

  /* ---- décoration ---- */
  let decorChange = false;
  const decor = monterDecor({ modifier: () => (modifie = decorChange = true), dire, ouvert: () => ouvert("dDeco") });
  $("dDeco").addEventListener("volet", () => decor.basculer());
  /* Les images d'une partition enregistrée arrivent après ses notes. Tant qu'elles manquent, on ne peut ni les changer ni les écraser. */
  async function chargerDecor(p) {
    const boutonDeco = document.querySelector('[aria-controls="dDeco"]');
    boutonDeco.disabled = !p.decorPret;
    decor.ouvrir(p.decor);
    if (p.decorPret) return;
    const r = await envoyer("GET", null, `/decor?id=${encodeURIComponent(p.id)}`);
    if (P !== p) return;
    if (!r.ok) return dire("Les images de cette partition n’ont pas pu se charger. " + r.erreur, true);
    p.decorPret = true;
    decor.ouvrir(r.decor);
    boutonDeco.disabled = false;
  }

  /* ---- atelier ---- */
  function ouvrir(p) {
    stopSeq();
    // Relire la même partition garde la voix affichée.
    v = P?.source && P.source === p.source && p.voix[v]?.nom === P.voix[v].nom ? v : 0;
    P = p;
    frappe = null;
    $("dCouplet").value = 0;
    bars = P.voix[v].bars;
    premiereNote();
    passe = [];
    modifie = false;
    $("dAtelier").hidden = false;
    for (const [k, i] of FICHE) $(i).value = p[k] || "";
    main.ouvrir(p.signatureTracee);
    entete();
    fermer();
    p.decorPret ??= !p.id;
    decorChange = !!p.decorChange;
    chargerDecor(p);
    $("dTon").value = p.tonalite;
    $("dMesure").value = p.mesure;
    $("dTempo").value = p.tempo;
    $("dSource").hidden = !p.source;
    if (p.source) {
      const s = p.source,
        garde = $("dPortee").value;
      $("dPortee").innerHTML = (s.voix ? '<option value="">Toutes les voix</option>' : "") + Array.from({ length: Math.max(1, s.portees) }, (_, i) => `<option value="${i}">La portée ${i + 1}${i ? "" : ", en haut"}</option>`).join("");
      $("dPortee").value = garde !== "" && +garde < s.portees ? garde : s.voix ? "" : "0";
      $("dVoixBloc").hidden = s.genre !== "image" || $("dPortee").value === "";
      $("dOriginal").hidden = !s.vues.length;
      $("dVues").replaceChildren(...s.vues);
    }
    $("dSuppr").hidden = !p.id;
    dessiner();
    lister();
  }
  const plat = () => bars.flat();
  const premiereNote = () => (choix = Math.max(0, plat().findIndex((n) => n.l !== "R")));
  function montrerVoix() {
    const plusieurs = P.voix.length > 1;
    $("dVoixListe").hidden = $("dToutesBloc").hidden = $("dImprimerTout").hidden = $("dParolesTout").hidden = !plusieurs;
    $("dVoixListe").replaceChildren(
      ...(plusieurs ? P.voix : []).map((x, i) => {
        const b = document.createElement("button"),
          n = mesuresFausses(x.bars, P.mesure).size;
        const sigle = document.createElement("span");
        sigle.className = `sigle v${i % 4}`;
        sigle.setAttribute("aria-hidden", "true");
        sigle.textContent = sigles(P.voix.map((q) => q.nom))[i];
        b.append(sigle, x.nom);
        if (n) {
          const s = document.createElement("small");
          s.textContent = `${n} à vérifier`;
          b.append(s);
        }
        b.setAttribute("aria-pressed", i === v);
        b.onclick = () => {
          stopSeq();
          v = i;
          frappe = null;
          bars = x.bars;
          premiereNote();
          dessiner();
          $("dVoixListe").children[i]?.focus();
        };
        return b;
      }),
    );
    $("dHauteur").textContent = mont.texte ? mont.texte : !plusieurs ? "" : P.voix[v].octave === 1 ? "Sur la guitare, cette voix sonne à la hauteur où elle est chantée." : P.voix[v].octave === 0 ? "Sur la guitare, cette voix sonne une octave plus bas que le chant." : "";
  }
  /* « soprano, alto et basse » */
  const liste = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} et ${l.at(-1)}`);
  /* « 1 à 4, 7 et 9 » */
  const plages = (l) => {
    const r = [];
    for (const i of l) if (r.length && r.at(-1)[1] === i - 1) r.at(-1)[1] = i; else r.push([i, i]); // prettier-ignore
    return liste(r.flatMap(([a, b]) => (b - a > 1 ? `${a} à ${b}` : a === b ? a : [a, b])));
  };
  function montrerChanteurs(c) {
    $("dChanteurs").hidden = !c;
    if (!c) return;
    const n = c.mesures.length,
      tous = c.mesures.flatMap((m, i) => (m.muettes.length ? [] : [i + 1])),
      memes = new Map();
    c.mesures.forEach((m, i) => {
      for (const g of m.groupes)
        if (g.length > 1) {
          const k = g.length === c.noms.length ? "toutes les voix" : liste(g.map((q) => c.noms[q].toLowerCase()));
          memes.set(k, [...(memes.get(k) || []), i + 1]);
        }
    });
    const mes = (l) => (l.length === n ? "du début à la fin" : `${l.length > 1 ? "aux mesures" : "à la mesure"} ${plages(l)}`);
    $("dQuiChante").textContent = tous.length ? `Toutes les voix chantent ${mes(tous)}.` : "Les voix ne chantent jamais toutes ensemble.";
    $("dMeme").textContent = memes.size ? `Même mélodie : ${[...memes].map(([k, l]) => `${k} ${mes(l)}`).join(" ; ")}.` : "Chaque voix a sa propre mélodie : aucune mesure n’est chantée pareil par deux voix.";
  }
  function repere() {
    document.querySelectorAll("#dScore .choisie").forEach((e) => e.classList.remove("choisie"));
    els[choix]?.forEach((e) => e.classList.add("choisie"));
    const n = plat()[choix];
    if (!n) return;
    $("dNote").textContent = n.l === "R" ? "Silence" : mont.dire ? mont.dire(n) : `${nomNote(n)}, ${["corde de Mi grave", "corde de La", "corde de Ré", "corde de Sol", "corde de Si", "corde de Mi aigu"][n.s]}, ${n.f ? "case " + n.f : "à vide"}`;
    $("dOutils").querySelectorAll("[data-d]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.d === n.d));
    for (const [k, v] of [["dot", n.dot], ["tri", n.tri], ["tie", n.tie], ["silence", n.l === "R"]]) $("dOutils").querySelector(`[data-a="${k}"]`).setAttribute("aria-pressed", !!v); // prettier-ignore
    if (document.activeElement !== $("dAccord")) $("dAccord").value = n.c || "";
    if (document.activeElement !== $("dSyllabe") || $("dSyllabe").dataset.note !== String(choix)) $("dSyllabe").value = n.p?.[couplet()] ?? "";
    $("dSyllabe").dataset.note = choix;
    $("dSyllabe").disabled = !chantables(bars).includes(n);
  }
  let dessin = 0;
  async function dessiner() {
    if (!P || $("dAtelier").offsetParent === null) return;
    mont = monture(instrument(), bars, P.voix[v].octave ?? 0);
    montrerVoix();
    const moi = ++dessin,
      faux = mesuresFausses(bars, P.mesure),
      defile = $("dScore").scrollLeft,
      noms = P.voix.map((x) => x.nom),
      chanteurs = P.voix.length > 1 ? { noms, sigles: sigles(noms), mesures: quiChante(P.voix) } : undefined;
    montrerChanteurs(chanteurs);
    const e = await engrave("dScore", bars, P.tonalite, P.mesure, $("dNoms").checked, {
      alertes: faux,
      inst: mont,
      chanteurs,
      choisir: (i) => {
        if (enLecture()) return;
        choix = i;
        repere();
      },
    });
    if (moi !== dessin) return;
    els = e;
    $("dScore").scrollLeft = defile;
    preparerSons(mont.id, plat().filter((n) => n.m != null).map(mont.joue)).catch(() => {}); // prêts si l'on touche une note
    $("dFaux").textContent = faux.size
      ? `En jaune : ${faux.size > 1 ? `${faux.size} mesures dont la durée ne tombe pas juste` : "une mesure dont la durée ne tombe pas juste"}. Touchez « Corriger », puis la note à changer, ou changez la mesure.`
      : "";
    repere();
    montrerParoles();
    const accords = accordsDe(bars),
      capo = mont.id === "guitare" && capodastre(accords, armureDe(P.tonalite)),
      notesDe = (c) => `<p class="notes">${[...new Set((sonsDe(c) ?? []).map((m) => m % 12))].map((pc) => joliNote(pc, armureDe(P.tonalite))).join(" ")}</p>`,
      vue = { guitare: (c) => diagramme(c), ukulele: (c) => diagramme(c, accordUkulele(c)) }[mont.id] ?? notesDe;
    $("dAccords").innerHTML = accords.map((c) => `<figure>${vue(c)}<figcaption>${joli(c)}</figcaption></figure>`).join("");
    $("dCapoBloc").hidden = !capo;
    if (capo) {
      $("dCapoTexte").textContent = `Capodastre en case ${capo.case} : vous jouez ces positions plus simples et la guitare sonne dans la bonne tonalité.`;
      $("dCapo").innerHTML = accords
        .map((c, i) => `<figure>${diagramme(capo.jeu[i])}<figcaption>${joli(capo.jeu[i])}<small>pour ${joli(c)}</small></figcaption></figure>`)
        .join("");
    }
    $("dSansAccord").hidden = accords.length > 0;
  }

  /* ---- paroles ---- */
  const couplet = () => +$("dCouplet").value;
  $("dCouplet").innerHTML = Array.from({ length: COUPLETS_MAX }, (_, i) => `<option value="${i}">${i + 1}</option>`).join("");
  let frappe = null; // une saisie en cours : un seul « Annuler » la défait en entier
  function compterParoles() {
    const N = chantables(bars),
      pris = N.findLastIndex((n) => n.p?.[couplet()]) + 1,
      reste = frappe?.reste ?? pris - N.length;
    $("dParolesMsg").textContent = !pris
      ? `${N.length} notes attendent une syllabe.`
      : reste > 0
        ? `${reste} syllabe${reste > 1 ? "s" : ""} de trop pour cette mélodie : elle${reste > 1 ? "s ne sont" : " n’est"} pas affichée${reste > 1 ? "s" : ""}.`
        : reste < 0
          ? `Encore ${-reste} note${reste < -1 ? "s" : ""} sans parole à la fin.`
          : "Chaque note a sa syllabe.";
  }
  function montrerParoles() {
    if (!frappe) $("dTexte").value = texteDe(bars, couplet());
    compterParoles();
  }
  $("dTexte").oninput = () => {
    const poser = () => void (frappe = { reste: poserTexte(bars, $("dTexte").value, couplet()) });
    poser.saisie = true;
    if (frappe) {
      poser();
      modifie = true;
      dessiner();
    } else changer(poser);
  };
  $("dTexte").onblur = () => {
    // Des syllabes en trop restent à l'écran : elles seraient perdues.
    if (frappe && frappe.reste <= 0) {
      frappe = null;
      montrerParoles();
    }
  };
  $("dCouplet").onchange = () => {
    frappe = null;
    montrerParoles();
    repere();
  };
  $("dCouper").onclick = () => {
    if (!$("dTexte").value.trim()) return void $("dTexte").focus();
    $("dTexte").value = couperTexte($("dTexte").value);
    $("dTexte").oninput();
  };
  $("dParolesTout").onclick = () => {
    const seules = P.voix.filter((x, i) => i !== v && nbCouplets(x.bars));
    if (seules.length && !confirm("Remplacer les paroles des autres voix par celles de cette voix ?")) return;
    changer(() => P.voix.forEach((x, i) => i !== v && copierParoles(bars, x.bars, duree)));
    dire(`Paroles mises sur toutes les voix, aux notes chantées en même temps que ${P.voix[v].nom.toLowerCase()}.`);
  };
  $("dSyllabe").onchange = (e) =>
    changer(() => {
      const n = plat()[+e.target.dataset.note];
      if (!n || n.l === "R" || (n.p?.[couplet()] ?? "") === e.target.value.trim()) return false;
      mettre(n, couplet(), e.target.value);
    });
  /* Entrée : garde la syllabe et passe à la note suivante, pour écrire tout le couplet sans quitter le clavier. */
  $("dSyllabe").onkeydown = (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    $("dSyllabe").onchange(e);
    const N = chantables(bars),
      suivante = plat().findIndex((n, i) => i > choix && N.includes(n));
    if (suivante < 0) return;
    choix = suivante;
    repere();
    $("dSyllabe").select();
  };
  function changer(f) {
    if (!P) return;
    stopSeq();
    const avant = { textes: P.voix.map((x) => ecrire(x.bars)), v, choix, tonalite: P.tonalite };
    if (f() === false) return;
    if (!f.saisie) frappe = null;
    passe.push(avant);
    if (passe.length > 200) passe.shift();
    modifie = true;
    choix = Math.min(choix, plat().length - 1);
    dessiner();
  }
  const ou = () => {
    let i = choix;
    for (const [k, b] of bars.entries()) {
      if (i < b.length) return [k, i];
      i -= b.length;
    }
    return [0, 0];
  };
  const entendre = () => {
    const n = plat()[choix];
    if (n?.m) {
      audio();
      if (mont.id === "guitare") note(n.m);
      else sonner(mont.id, mont.joue(n));
    }
  };
  const ACTIONS = {
    haut: () => monterNote(1),
    bas: () => monterNote(-1),
    octave: () => monterNote(12),
    octaveBas: () => monterNote(-12),
    dot: () => bascule("dot"),
    tri: () => bascule("tri"),
    tie: () => bascule("tie"),
    silence: () =>
      changer(() => {
        const n = plat()[choix];
        delete n.p;
        Object.assign(n, n.l === "R" ? { l: "C", a: "", o: 5 } : { l: "R", a: "", o: 0, tie: false, force: null });
        calculer(n);
      }),
    ajouter: () =>
      changer(() => {
        const [k, i] = ou(),
          n = bars[k][i];
        bars[k].splice(i + 1, 0, calculer({ ...n, c: undefined, partie: undefined, p: undefined, tie: false }));
        choix++;
      }),
    couper: () =>
      changer(() => {
        const [k, i] = ou();
        if (i === bars[k].length - 1) {
          bars.splice(k + 1, 0, [calculer({ l: "R", a: "", o: 0, d: P.mesure === "2/4" ? "h" : P.mesure === "3/4" || P.mesure === "6/8" ? "h" : "w", dot: P.mesure === "3/4" || P.mesure === "6/8" })]);
        } else bars.splice(k, 1, bars[k].slice(0, i + 1), bars[k].slice(i + 1));
        choix++;
      }),
    joindre: () =>
      changer(() => {
        const [k] = ou();
        if (!bars[k + 1]) return false;
        bars.splice(k, 2, [...bars[k], ...bars[k + 1]]);
      }),
    supprimer: () =>
      changer(() => {
        if (plat().length < 2) return false;
        const [k, i] = ou();
        const [n] = bars[k].splice(i, 1);
        if (n.c && bars[k][i] && !bars[k][i].c) bars[k][i].c = n.c;
        if (n.partie && bars[k][i]) bars[k][i].partie = n.partie;
        if (!bars[k].length) bars.splice(k, 1);
        choix = Math.max(0, choix - (i ? 1 : 0));
      }),
    parolesApres: () => changer(() => decaler(bars, choix, 1)),
    parolesAvant: () => changer(() => decaler(bars, choix, -1)),
    avant: () => aller(-1),
    apres: () => aller(1),
    annuler: () => {
      const a = passe.pop();
      if (!a) return;
      frappe = null;
      stopSeq();
      P.voix.forEach((x, i) => (x.bars = lire(a.textes[i])));
      v = a.v;
      bars = P.voix[v].bars;
      choix = a.choix;
      P.tonalite = $("dTon").value = a.tonalite;
      dessiner();
    },
  };
  function monterNote(k) {
    changer(() => {
      const n = plat()[choix];
      if (n.l === "R") return false;
      monter(n, k, armureDe(P.tonalite));
    });
    entendre();
  }
  const bascule = (k) =>
    changer(() => {
      const n = plat()[choix];
      if (k === "tie" && n.l === "R") return false;
      n[k] = !n[k];
      calculer(n);
    });
  function aller(k) {
    choix = Math.min(plat().length - 1, Math.max(0, choix + k));
    repere();
    els[choix]?.[0]?.scrollIntoView({ block: "nearest", inline: "nearest" });
    entendre();
  }
  $("dOutils").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b?.dataset.a) ACTIONS[b.dataset.a]();
    if (b?.dataset.d)
      changer(() => {
        const n = plat()[choix];
        n.d = b.dataset.d;
        calculer(n);
      });
  });
  addEventListener("keydown", (e) => {
    if ($("v-dechiffrer").hidden || !P || e.ctrlKey || e.metaKey || e.altKey || !e.target.closest?.("#dScore, #dOutils") || e.target.matches("input")) return;
    const a = { ArrowUp: "haut", ArrowDown: "bas", ArrowLeft: "avant", ArrowRight: "apres", Delete: "supprimer", Backspace: "supprimer" }[e.key];
    if (!a) return;
    e.preventDefault();
    ACTIONS[a]();
  });
  $("dAccord").onchange = (e) => {
    const v = e.target.value.trim().replace("♭", "b").replace("♯", "#");
    if (v && !decouper(v)) {
      dire("Accord inconnu. Écrivez par exemple C, Am, F#m, Bb ou G7.", true);
      return;
    }
    dire("");
    changer(() => {
      const n = plat()[choix];
      if (v) n.c = v;
      else delete n.c;
    });
  };
  $("dTrouver").onclick = () => changer(() => {
      const [une, ...autres] = P.voix;
      trouverAccords(une.bars, autres.length ? ensemble(P.voix) : null, P.tonalite, P.mesure);
      for (const x of autres) copierAccords(une.bars, x.bars);
    });
  $("dTon").onchange = (e) => {
    const t = e.target.value;
    if (P.source?.genre === "image" && !passe.length && armureDe(t) !== armureDe(P.tonalite)) return void depuisSource(travail, t).catch((x) => dire(x.message, true));
    changer(() => {
      P.tonalite = t;
    });
  };
  $("dMesure").onchange = (e) =>
    changer(() => {
      P.mesure = e.target.value;
    });
  const tr = (k) =>
    changer(() => {
      const m = P.voix.flatMap((x) => x.bars.flat()).filter((n) => n.l !== "R").map((n) => n.m); // prettier-ignore
      if (Math.min(...m) + k < 40 || Math.max(...m) + k > 79) {
        dire(P.voix.length > 1 ? "Une des voix sortirait du manche de la guitare." : "La mélodie sortirait du manche de la guitare.", true);
        return false;
      }
      const nouvelles = P.voix.map((x) => transposer(x.bars, P.tonalite, k));
      P.tonalite = $("dTon").value = nouvelles[0];
    });
  $("dPlusHaut").onclick = () => tr(1);
  $("dPlusBas").onclick = () => tr(-1);
  for (const i of ["dPortee", "dVoix"]) {
    let avant;
    $(i).onfocus = () => (avant = $(i).value);
    $(i).onchange = async () => {
      if (passe.length && !confirm("Relire l’original effacera vos corrections. Continuer ?")) return void ($(i).value = avant);
      avant = $(i).value;
      try {
        await depuisSource();
      } catch (e) {
        dire(e.message, true);
      }
    };
  }
  $("dNoms").onchange = () => {
    stopSeq();
    dessiner();
  };
  $("dSon").onchange = $("dVitesse").onchange = $("dAvec").onchange = $("dToutes").onchange = () => stopSeq();
  $("dJouer").onclick = async () => {
    if (enLecture()) return stopSeq();
    audio();
    const toutes = P.voix.length > 1 && $("dToutes").checked,
      chant = $("dSon").value === "chant",
      place = (i) => (toutes ? -0.45 + (0.9 * i) / (P.voix.length - 1) : 0),
      autres = toutes
        ? P.voix.map((x, i) => ({ bars: x.bars, hauteur: (n) => chantee(n, x.octave), chant: chant ? place(i) : undefined })).filter((_, i) => i !== v)
        : [],
      // Chantée ou avec les autres, chaque voix reprend sa hauteur de chant. Seule à la guitare, elle garde celle de la tablature.
      hauteur = toutes || chant ? (n) => chantee(n, P.voix[v].octave) : mont.joue,
      inst = chant || mont.id === "guitare" ? undefined : mont.id;
    if (chant) {
      const piece = bars,
        essai = (ecoute = {});
      $("dJouer").textContent = "Chargement…";
      try {
        await preparerChant([{ bars, hauteur }, ...autres].flatMap((x) => x.bars.flat().filter((n) => n.m != null).map(x.hauteur)));
      } catch {
        if (essai === ecoute) dire("Les voix chantées n’ont pas pu se charger. Vérifiez la connexion ou choisissez le son de l’instrument.", true);
        return void ($("dJouer").textContent = "Écouter");
      }
      if (essai !== ecoute || enLecture()) return;
      if (piece !== bars || $("v-dechiffrer").hidden) return void ($("dJouer").textContent = "Écouter");
    }
    if (inst) {
      const piece = bars;
      try {
        if (!(await sonsPrets($("dJouer"), inst, [{ bars, hauteur }, ...autres].flatMap((x) => x.bars.flat().filter((n) => n.m != null).map(x.hauteur))))) return;
      } catch {
        return dire(`Le son de ${INSTRUMENTS[inst].la} n’a pas pu se charger. Vérifiez la connexion, puis réessayez.`, true);
      }
      if (piece !== bars || inst !== instrument() || $("v-dechiffrer").hidden) return;
    }
    // Pendant la lecture, rien que la partition.
    const corrigeait = ouvert("dOutils");
    fermer();
    jouerMorceau(bars, (+$("dTempo").value || 80) * $("dVitesse").value, {
      inst,
      sons: $("dAvec").checked ? sonsDe : null,
      hauteur,
      autres,
      chant: chant ? place(v) : undefined,
      repere: (i) => {
        document.querySelectorAll("#dScore .now").forEach((e) => e.classList.remove("now"));
        if (i < 0) return;
        els[i]?.forEach((e) => e.classList.add("now"));
        els[i]?.[0]?.scrollIntoView({ block: "nearest", inline: "nearest" });
      },
      fin: () => {
        $("dJouer").textContent = "Écouter";
        // La correction en cours reprend là où elle était, sauf si un autre volet a été ouvert entre-temps.
        if (corrigeait && !["dReglages", "dParoles", "dFiche", "dDeco"].some(ouvert)) volet("dOutils", true);
      },
      boucle: () => $("dBoucle").checked,
    });
    $("dJouer").textContent = "Arrêter";
  };
  function recevoir(fichiers) {
    // Les captures d'une même partition se suivent dans l'ordre de leur nom : la date ou le numéro.
    const f = [...fichiers].sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true }));
    if (!f.length) return;
    if (modifie && !confirm("La partition ouverte n’est pas enregistrée. L’abandonner ?")) {
      $("dFichier").value = "";
      return;
    }
    ouvrirFichier(f);
  }
  $("dFichier").onchange = (e) => recevoir(e.target.files);

  /* ---- glisser-déposer : partout sur l'écran Déchiffrer ---- */
  const ecran = $("v-dechiffrer"),
    porteFichier = (e) => !!e.dataTransfer?.types.includes("Files"),
    pret = () => !ecran.hidden && !$("dFichier").disabled,
    survol = (oui) => $("dDepot").classList.toggle("survol", oui);
  addEventListener("dragover", (e) => {
    if (!porteFichier(e)) return;
    // Sans cela, un fichier lâché à côté remplacerait la page et le travail en cours.
    e.preventDefault();
    e.dataTransfer.dropEffect = pret() ? "copy" : "none";
    survol(pret());
  });
  addEventListener("dragleave", (e) => {
    if (!e.relatedTarget) survol(false);
  });
  addEventListener("drop", (e) => {
    if (!porteFichier(e)) return;
    e.preventDefault();
    survol(false);
    if (!pret()) return;
    // Pendant la décoration, une image lâchée se pose sur la partition au lieu d'être déchiffrée.
    if (ouvert("dDeco") && !$("dAtelier").hidden) return void decor.ajouterImages([...e.dataTransfer.files]);
    $("dDepot").scrollIntoView({ block: "center" });
    recevoir(e.dataTransfer.files);
  });
  $("dEcrire").onclick = () => {
    if (modifie && !confirm("La partition ouverte n’est pas enregistrée. L’abandonner ?")) return;
    travail++;
    source = null;
    ouvrir({ titre: "", ...derniereSignature(), tonalite: "C", mesure: "4/4", tempo: 80, voix: [{ nom: "", octave: 0, bars: lire(VIDE) }] });
    dire("");
    volet("dFiche", true);
    $("dAtelier").scrollIntoView();
    $("dTitre").focus({ preventScroll: true });
  };
  for (const i of [...FICHE.map((x) => x[1]), "dTempo"])
    $(i).oninput = () => {
      modifie = true;
      entete();
      if ($("dTitre").value.trim() && $("dMsg").classList.contains("erreur")) dire("");
    };
  /* toutes : une partition par voix, chacune sur sa feuille. */
  async function tirer(toutes) {
    if (!P) return;
    stopSeq();
    if (!P.decorPret) return dire("Les images de la partition se chargent encore. Réessayez dans un instant.", true);
    const f = fiche(),
      noms = P.voix.map((x) => x.nom),
      chanteurs = noms.length > 1 ? { noms, sigles: sigles(noms), mesures: quiChante(P.voix) } : undefined,
      choisies = toutes ? P.voix : [P.voix[v]],
      { tonalite, mesure } = P,
      titre = f.titre || "Sans titre";
    for (const b of [$("dImprimer"), $("dImprimerTout")]) b.disabled = true;
    try {
      await imprimer(
        choisies.map((x) => ({
          titre,
          sousTitre: x.nom,
          credits: $("eCredits").textContent,
          signature: f.signature,
          signatureTracee: f.signatureTracee,
          decor: decor.valeur(),
          // Gravée depuis une copie : la partition à l'écran garde ses propres notes.
          graver: (id) => {
            const copie = lire(ecrire(x.bars));
            return engrave(id, copie, tonalite, mesure, $("dNoms").checked, { inst: monture(instrument(), copie, x.octave ?? 0), chanteurs });
          },
        })),
        choisies.length === 1 && x1(choisies) ? `${titre}, ${x1(choisies)}` : titre,
      );
    } catch (e) {
      dire(e.message, true);
    }
    for (const b of [$("dImprimer"), $("dImprimerTout")]) b.disabled = false;
  }
  const x1 = (l) => l[0].nom;
  $("dImprimer").onclick = () => tirer(false);
  $("dImprimerTout").onclick = () => tirer(true);
  $("dSauver").onclick = async () => {
    const infos = fiche();
    if (!infos.titre) {
      dire("Donnez un titre à la partition avant de l’enregistrer.", true);
      fermer();
      volet("dFiche", true);
      $("dTitre").focus();
      return;
    }
    const tempo = Math.min(240, Math.max(30, Math.round(+$("dTempo").value || 80)));
    $("dTempo").value = tempo;
    const c = { ...infos, tonalite: P.tonalite, mesure: P.mesure, tempo, ...(P.voix.length > 1 ? { voix: P.voix.map((x) => ({ nom: x.nom, octave: x.octave, partition: ecrire(x.bars) })) } : { partition: ecrire(bars) }) };
    $("dSauver").disabled = true;
    const ouverte = P,
      r = await envoyer("POST", P.id ? { ...c, id: P.id } : c);
    if (r.ok) ouverte.id = r.id;
    let decorRate = "";
    if (r.ok && decorChange && ouverte.decorPret) {
      decorChange = false;
      const d = await envoyer("PUT", { id: r.id, decor: estVide(decor.valeur()) ? null : decor.valeur() }, "/decor");
      if (!d.ok) {
        decorChange = true;
        decorRate = d.erreur;
      }
    }
    $("dSauver").disabled = false;
    if (!r.ok) return dire("Pas enregistré. " + r.erreur, true);
    modifie = decorChange;
    $("dSuppr").hidden = false;
    miennes = [{ partition: c.voix?.[0].partition, voix: null, ...c, id: r.id }, ...miennes.filter((p) => p.id !== r.id)];
    lister();
    dire(decorRate ? `Partition enregistrée, mais pas ses images. ${decorRate}` : "Partition enregistrée sur votre compte.", !!decorRate);
  };
  $("dSuppr").onclick = async () => {
    if (!confirm(`Supprimer « ${$("dTitre").value || P.titre} » de votre compte ?`)) return;
    const r = await envoyer("DELETE", { id: P.id });
    if (!r.ok) return dire("Pas supprimé. " + r.erreur, true);
    miennes = miennes.filter((p) => p.id !== P.id);
    P = null;
    modifie = false;
    stopSeq();
    $("dAtelier").hidden = true;
    lister();
    dire("Partition supprimée.");
  };
  addEventListener("beforeunload", (e) => {
    if (modifie) e.preventDefault();
  });
  charger();
  const changerInstrument = () => {
    // Choisir un instrument, c'est vouloir l'entendre.
    $("dSon").value = "instrument";
    dessiner();
  };
  return { dessiner, changerInstrument };
}
