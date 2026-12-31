import type { Metadata } from "next";
import { FormulaireFormule, FormulaireReglages, type ChampReglage } from "@/components/Administration";
import CadreAdmin from "@/components/CadreAdmin";
import { CONSTANTES, exigerAdmin } from "@/lib/serveur/administration";
import { db } from "@/lib/serveur/db";
import { REGLAGES, reglages, type Cle } from "@/lib/serveur/reglages";

export const metadata: Metadata = { title: "Paramètres" };

export default async function Page() {
  await exigerAdmin("/administration/parametres");
  const [valeurs, formules] = await Promise.all([reglages(), db.formule.findMany({ orderBy: { mois: "asc" } })]);
  const groupes = new Map<string, ChampReglage[]>();
  for (const [cle, c] of Object.entries(REGLAGES)) {
    const { groupe, nom, type } = c;
    groupes.set(groupe, [
      ...(groupes.get(groupe) ?? []),
      {
        cle,
        nom,
        type,
        valeur: valeurs[cle as Cle],
        aide: "aide" in c ? c.aide : undefined,
        max: "max" in c ? c.max : undefined,
        min: "min" in c ? c.min : undefined,
        unite: "unite" in c ? c.unite : undefined,
        saisie: "saisie" in c ? c.saisie : undefined,
      },
    ]);
  }
  return (
    <CadreAdmin page="/administration/parametres" titre="Paramètres" texte="Ce que vous pouvez changer vous-même, puis ce qui reste fixe.">
      <div className="band stack-y">
        <h2>Paramètres modifiables</h2>
        <FormulaireReglages groupes={[...groupes].map(([nom, champs]) => ({ nom, champs }))} />
      </div>
      <div className="band stack-y">
        <h2>Formules Premium</h2>
        <p>Un nouveau prix vaut pour les prochains achats. Les paiements déjà faits ne changent pas.</p>
        <div className="two">
          {formules.map((f) => (
            <FormulaireFormule key={f.id} f={f} />
          ))}
        </div>
      </div>
      <div className="band stack-y">
        <h2>Constantes</h2>
        <p>Ces valeurs ne se changent pas ici : la sécurité ou le fonctionnement du site en dépend.</p>
        <table className="empile">
          <thead>
            <tr>
              <th>Champ</th>
              <th>Valeur</th>
              <th>Pourquoi</th>
            </tr>
          </thead>
          <tbody>
            {CONSTANTES.map((c) => (
              <tr key={c.nom}>
                <td>
                  <strong>{c.nom}</strong>
                </td>
                <td>{c.valeur}</td>
                <td className="soft">{c.raison}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </CadreAdmin>
  );
}
