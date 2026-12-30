// Un « navigateur » de test : garde ses cookies et appelle les routes comme le ferait un vrai.
type Route = (requete: Request, ctx: never) => Promise<Response>;

let actif: Navigateur;

export class Navigateur {
  cookies = new Map<string, string>();
  constructor(
    public ip = `test-ip-${Math.random()}`,
    public origine = "http://localhost:3000",
  ) {}

  async appeler(route: Route, corps?: unknown, params: Record<string, string> = {}, recherche = "") {
    // Une seule requête à la fois par test : le contexte est repris juste avant l'appel.
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    actif = this;
    const r = await route(new Request("http://localhost:3000/api/test" + recherche, corps === undefined ? {} : { method: "POST", body: JSON.stringify(corps) }), {
      params: Promise.resolve(params),
    } as never);
    return { status: r.status, corps: await r.json() };
  }
}

export const faux = {
  cookies: async () => {
    const pot = actif.cookies;
    return {
      get: (n: string) => (pot.has(n) ? { name: n, value: pot.get(n) } : undefined),
      set: (n: string, v: string) => void pot.set(n, v),
      delete: (n: string) => void pot.delete(n),
    };
  },
  headers: async () => new Headers({ host: "localhost:3000", origin: actif.origine, "x-real-ip": actif.ip, "user-agent": "test" }),
};
