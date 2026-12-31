import "server-only";
import { db } from "./db";
import { log } from "./journal";

/* ── Réglages du site ──
   Tout ce qu'un administrateur peut changer sans toucher au code. Le reste (sécurité, format des partitions…) est constant :
   voir CONSTANTES dans administration.ts. */

type Base = { nom: string; aide?: string; groupe: string };
type Champ = Base &
  (
    | { type: "texte"; defaut: string; max: number; forme?: RegExp; refus?: string; saisie?: "tel" | "email" | "url" }
    | { type: "nombre"; defaut: number; min: number; max: number; unite: string }
    | { type: "ouiNon"; defaut: boolean }
  );
const TEL = /^\+?[\d ().-]{6,24}$/;

export const REGLAGES = {
  annonce: { groupe: "Message aux visiteurs", nom: "Annonce", aide: "S’affiche en haut de toutes les pages. Laissez vide pour ne rien afficher.", type: "texte", defaut: "", max: 200 },
  slogan: { groupe: "Bas de page", nom: "Phrase de présentation", type: "texte", defaut: "La guitare pas à pas, et les chants de chorale voix par voix.", max: 160 },
  concepteur: { groupe: "Bas de page", nom: "Conçu et développé par", type: "texte", defaut: "Danytech", max: 80 },
  ville: { groupe: "Bas de page", nom: "Ville et pays", type: "texte", defaut: "Dakar, Sénégal", max: 80 },
  telephone: { groupe: "Bas de page", nom: "Téléphone", type: "texte", saisie: "tel", defaut: "", max: 25, forme: TEL, refus: "Téléphone : écrivez un numéro, par exemple +221 77 123 45 67." },
  whatsapp: { groupe: "Bas de page", nom: "WhatsApp", aide: "Avec l’indicatif du pays.", type: "texte", saisie: "tel", defaut: "", max: 25, forme: /^\+[\d ().-]{7,24}$/, refus: "WhatsApp : commencez par l’indicatif, par exemple +221 77 123 45 67." },
  email: { groupe: "Bas de page", nom: "Email de contact", type: "texte", saisie: "email", defaut: "", max: 120, forme: /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/, refus: "Email de contact : adresse invalide." },
  siteWeb: { groupe: "Bas de page", nom: "Site web", type: "texte", saisie: "url", defaut: "", max: 200, forme: /^https:\/\/[^\s<>"]+\.[^\s<>"]+$/, refus: "Site web : l’adresse doit commencer par https://." },
  pdfMention: { groupe: "Partitions", nom: "Mention en bas des PDF", aide: "Laissez vide pour n’en mettre aucune.", type: "texte", defaut: "Écrit avec Ekonting", max: 80 },
  partitionsMax: { groupe: "Partitions", nom: "Partitions par compte", type: "nombre", defaut: 100, min: 1, max: 500, unite: "au plus" },
  inscriptionsOuvertes: { groupe: "Comptes", nom: "Inscriptions ouvertes", aide: "Fermées, les comptes existants marchent toujours.", type: "ouiNon", defaut: true },
  inactiviteMinutes: { groupe: "Comptes", nom: "Déconnexion sans activité", type: "nombre", defaut: 30, min: 5, max: 1440, unite: "minutes" },
} satisfies Record<string, Champ>;

export type Cle = keyof typeof REGLAGES;
export type Reglages = { [K in Cle]: (typeof REGLAGES)[K]["defaut"] extends string ? string : (typeof REGLAGES)[K]["defaut"] extends number ? number : boolean };
const CHAMPS = Object.entries(REGLAGES) as [Cle, Champ][];

// Rend la valeur propre, ou un message d'erreur.
export function verifierReglage(cle: string, v: unknown): { ok: true; valeur: string | number | boolean } | { ok: false; erreur: string } {
  const c = Object.hasOwn(REGLAGES, cle) ? (REGLAGES[cle as Cle] as Champ) : null;
  if (!c) return { ok: false, erreur: "Réglage inconnu." };
  if (c.type === "ouiNon") return typeof v === "boolean" ? { ok: true, valeur: v } : { ok: false, erreur: `${c.nom} : répondez par oui ou non.` };
  if (c.type === "nombre")
    return typeof v === "number" && Number.isInteger(v) && v >= c.min && v <= c.max
      ? { ok: true, valeur: v }
      : { ok: false, erreur: `${c.nom} : un nombre entier entre ${c.min} et ${c.max}.` };
  if (typeof v !== "string") return { ok: false, erreur: `${c.nom} : texte attendu.` };
  const t = v.trim().replace(/\s+/g, " ");
  if (t.length > c.max) return { ok: false, erreur: `${c.nom} : ${c.max} caractères au plus.` };
  if (t && c.forme && !c.forme.test(t)) return { ok: false, erreur: c.refus ?? `${c.nom} : valeur invalide.` };
  return { ok: true, valeur: t };
}

const DEFAUTS = Object.fromEntries(CHAMPS.map(([k, c]) => [k, c.defaut])) as Reglages;
// Lus à presque chaque page : gardés dix secondes en mémoire.
let garde: { le: number; valeurs: Reglages } | null = null;

export async function reglages(): Promise<Reglages> {
  if (garde && Date.now() - garde.le < 10_000) return garde.valeurs;
  try {
    const valeurs: Record<string, unknown> = { ...DEFAUTS };
    for (const l of await db.reglage.findMany()) {
      const r = verifierReglage(l.cle, l.valeur);
      if (r.ok) valeurs[l.cle] = r.valeur;
    }
    garde = { le: Date.now(), valeurs: valeurs as Reglages };
    return garde.valeurs;
  } catch (e) {
    // Base injoignable : le site s'affiche avec les derniers réglages connus, sinon ceux d'origine.
    log.warn("Réglages illisibles", e);
    return garde?.valeurs ?? DEFAUTS;
  }
}

export async function changerReglages(voulus: Record<string, unknown>): Promise<{ ok: true; changes: string[] } | { ok: false; erreur: string }> {
  const propres: [string, string | number | boolean][] = [];
  for (const [cle, v] of Object.entries(voulus)) {
    const r = verifierReglage(cle, v);
    if (!r.ok) return r;
    propres.push([cle, r.valeur]);
  }
  garde = null;
  const avant = await reglages(),
    changes = propres.filter(([k, v]) => avant[k as Cle] !== v);
  await db.$transaction(changes.map(([cle, valeur]) => db.reglage.upsert({ where: { cle }, create: { cle, valeur }, update: { valeur } })));
  garde = null;
  return { ok: true, changes: changes.map(([k]) => k) };
}
