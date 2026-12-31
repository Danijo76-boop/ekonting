import type { Metadata } from "next";
import CadreAdmin from "@/components/CadreAdmin";
import { exigerAdmin } from "@/lib/serveur/administration";
import { db } from "@/lib/serveur/db";

export const metadata: Metadata = { title: "Journal" };
const FILTRES = { tout: "Tout", actions: "Actions sensibles", erreur: "Erreurs", warn: "Avertissements" } as const;
const NIVEAUX: Record<string, string> = { erreur: "Erreur", warn: "Avertissement", info: "Action" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await exigerAdmin("/administration/journal");
  const { voir } = await searchParams,
    filtre = typeof voir === "string" && Object.hasOwn(FILTRES, voir) ? voir : "tout";
  const lignes = await db.journalTechnique.findMany({
    where: filtre === "tout" ? {} : filtre === "actions" ? { categorie: "audit" } : { niveau: filtre },
    orderBy: { date: "desc" },
    take: 100,
  });
  return (
    <CadreAdmin page="/administration/journal" titre="Journal" texte="Les 100 derniers événements : actions des administrateurs, paiements, avertissements et erreurs.">
      <div className="band stack-y">
        <div className="row">
          {Object.entries(FILTRES).map(([k, nom]) => (
            <a className={`btn ${k === filtre ? "go" : ""}`} key={k} href={`/administration/journal?voir=${k}`} aria-current={k === filtre ? "true" : undefined}>
              {nom}
            </a>
          ))}
        </div>
        {!lignes.length && <p>Rien à signaler.</p>}
        <table className="empile">
          <tbody>
            {lignes.map((l) => (
              <tr key={l.id}>
                <td>{l.date.toLocaleString("fr-FR", { timeZone: "Africa/Dakar", dateStyle: "short", timeStyle: "short" })}</td>
                <td>{NIVEAUX[l.niveau] ?? l.niveau}</td>
                <td>
                  {l.message}
                  {l.details !== null && (
                    <details>
                      <summary>Détails</summary>
                      <pre>{JSON.stringify(l.details, null, 1)}</pre>
                    </details>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </CadreAdmin>
  );
}
