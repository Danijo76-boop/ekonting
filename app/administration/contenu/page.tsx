import type { Metadata } from "next";
import { BoutonAcces } from "@/components/Administration";
import CadreAdmin from "@/components/CadreAdmin";
import { exigerAdmin, TOUJOURS_GRATUIT } from "@/lib/serveur/administration";
import { db } from "@/lib/serveur/db";

export const metadata: Metadata = { title: "Contenu" };
const TYPES = [
  ["semaine", "Semaines du programme"],
  ["exercice", "Exercices"],
  ["accord", "Accords"],
  ["morceau", "Morceaux"],
] as const;

export default async function Page() {
  await exigerAdmin("/administration/contenu");
  const contenus = await db.contenu.findMany({ where: { publie: true }, orderBy: { ordre: "asc" }, select: { id: true, type: true, titre: true, acces: true } });
  return (
    <CadreAdmin page="/administration/contenu" titre="Contenu" texte="Choisissez ce qui est ouvert à tous et ce qui demande Premium. Le début du cours reste toujours gratuit, et l’écran des gammes fait partie de Premium.">
      {TYPES.map(([type, nom]) => (
        <div className="band stack-y" key={type}>
          <h2>{nom}</h2>
          <table>
            <tbody>
              {contenus
                .filter((c) => c.type === type)
                .map((c) => (
                  <tr key={c.id}>
                    <th scope="row">{c.titre}</th>
                    <td>{c.acces === "gratuit" ? "Gratuit" : "Premium"}</td>
                    <td>
                      <BoutonAcces id={c.id} titre={c.titre} acces={c.acces} fixe={TOUJOURS_GRATUIT.includes(c.id)} />
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      ))}
    </CadreAdmin>
  );
}
