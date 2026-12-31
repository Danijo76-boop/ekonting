import type { Metadata } from "next";
import { ActionsCompte } from "@/components/Administration";
import CadreAdmin from "@/components/CadreAdmin";
import { dateFr } from "@/lib/dates";
import { exigerAdmin } from "@/lib/serveur/administration";
import { db } from "@/lib/serveur/db";

export const metadata: Metadata = { title: "Comptes" };
const PAR_PAGE = 50;

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const moi = await exigerAdmin("/administration/comptes");
  const p = await searchParams,
    q = (typeof p.q === "string" ? p.q : "").trim().slice(0, 100),
    page = Math.min(10_000, Math.max(1, Math.floor(Number(p.page)) || 1)),
    maintenant = new Date();
  const ou = {
    email: { not: { endsWith: "@compte.invalid" } },
    ...(q && { OR: [{ nom: { contains: q, mode: "insensitive" as const } }, { email: { contains: q, mode: "insensitive" as const } }] }),
  };
  const [total, comptes] = await Promise.all([
    db.utilisateur.count({ where: ou }),
    db.utilisateur.findMany({
      where: ou,
      orderBy: [{ role: "desc" }, { inscritLe: "desc" }, { id: "asc" }],
      skip: (page - 1) * PAR_PAGE,
      take: PAR_PAGE,
      select: {
        id: true,
        nom: true,
        email: true,
        role: true,
        suspendu: true,
        inscritLe: true,
        derniereConnexion: true,
        abonnements: { where: { annuleLe: null, fin: { gt: maintenant } }, orderBy: { fin: "desc" }, select: { fin: true, paiementId: true } },
      },
    }),
  ]);
  const vers = (n: number) => `/administration/comptes?${new URLSearchParams({ ...(q && { q }), page: String(n) })}`;
  return (
    <CadreAdmin page="/administration/comptes" titre="Comptes" texte="Chercher un élève, offrir Premium, nommer un administrateur ou suspendre un compte.">
      <div className="band stack-y">
        <form className="row" action="/administration/comptes">
          <label className="champ">
            Nom ou email
            <input name="q" type="search" defaultValue={q} />
          </label>
          <button>Chercher</button>
        </form>
        <p>{total ? `${total} compte${total > 1 ? "s" : ""}` : "Aucun compte trouvé."}</p>
        <table className="empile">
          <thead>
            <tr>
              <th>Compte</th>
              <th>Rôle et accès</th>
              <th>Dates</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {comptes.map((c) => (
              <tr key={c.id}>
                <td>
                  <strong>{c.nom}</strong>
                  <br />
                  {c.email}
                </td>
                <td>
                  {c.role === "admin" ? "Administrateur" : "Élève"}
                  {c.suspendu && ", suspendu"}
                  <br />
                  {c.abonnements[0] ? `Premium jusqu’au ${dateFr(c.abonnements[0].fin)}` : "Gratuit"}
                </td>
                <td>
                  Inscrit le {dateFr(c.inscritLe)}
                  <br />
                  {c.derniereConnexion ? `Vu le ${dateFr(c.derniereConnexion)}` : "Jamais connecté"}
                </td>
                <td>
                  <ActionsCompte
                    c={{ id: c.id, nom: c.nom, admin: c.role === "admin", suspendu: c.suspendu, moi: c.id === moi.id, offert: c.abonnements.some((a) => !a.paiementId) }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="row">
          {page > 1 && (
            <a className="btn" href={vers(page - 1)}>
              Page précédente
            </a>
          )}
          {page * PAR_PAGE < total && (
            <a className="btn" href={vers(page + 1)}>
              Page suivante
            </a>
          )}
        </div>
      </div>
    </CadreAdmin>
  );
}
