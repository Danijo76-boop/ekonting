// Ajoute des mois de calendrier : le 31 janvier + 1 mois donne le dernier jour de février, pas le 3 mars.
export function ajouterMois(date: Date, mois: number): Date {
  const d = new Date(date);
  const jour = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + mois);
  const dernier = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(jour, dernier));
  return d;
}

const JOUR_MS = 86_400_000;
export const versJour = (d: Date) => d.toISOString().slice(0, 10);

// Jour envoyé par le navigateur (date locale de l'élève) : accepté s'il est à un jour près celui du serveur.
export function jourAcceptable(jour: unknown, maintenant = new Date()): Date | null {
  if (typeof jour !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(jour)) return null;
  const d = new Date(`${jour}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || versJour(d) !== jour) return null;
  const aujourdhui = new Date(`${versJour(maintenant)}T00:00:00Z`);
  return Math.abs(d.getTime() - aujourdhui.getTime()) <= JOUR_MS ? d : null;
}

export const dateFr = (d: Date) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Dakar" });
export const fcfa = (n: number) => `${n.toLocaleString("fr-FR").replace(/\s/g, "\u00a0")}\u00a0FCFA`;
