// Pages visibles sans compte. Toutes les autres renvoient vers la connexion.
const PUBLIQUES = ["/", "/connexion", "/inscription", "/mot-de-passe-oublie", "/abonnement"];
export const estPagePublique = (chemin: string) => PUBLIQUES.includes(chemin);

export const versConnexion = (suite: string) => `/connexion?suite=${encodeURIComponent(suite)}`;

// Page où retourner après la connexion : uniquement une adresse du site, jamais un autre site.
export function suiteSure(suite: unknown): string {
  if (typeof suite !== "string" || !/^\/(?![/\\])[^\\\s]*$/.test(suite)) return "/cours";
  try {
    const url = new URL(suite, "http://site.invalid");
    return url.origin === "http://site.invalid" ? url.pathname + url.search : "/cours";
  } catch {
    return "/cours";
  }
}
