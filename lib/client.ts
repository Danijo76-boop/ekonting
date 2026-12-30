// Appel d'une route du site. Renvoie toujours un message d'erreur lisible, jamais une exception.
export async function appeler<T>(
  methode: string,
  url: string,
  corps?: unknown,
): Promise<{ ok: true; valeur: T } | { ok: false; erreur: string; status: number }> {
  try {
    const r = await fetch(url, {
      method: methode,
      cache: "no-store",
      ...(corps !== undefined && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }),
    });
    const d = await r.json().catch(() => ({}));
    return r.ok ? { ok: true, valeur: d as T } : { ok: false, erreur: d.erreur ?? "Une erreur est survenue. Réessayez.", status: r.status };
  } catch {
    return { ok: false, erreur: "Connexion impossible. Vérifiez votre réseau, puis réessayez.", status: 0 };
  }
}
