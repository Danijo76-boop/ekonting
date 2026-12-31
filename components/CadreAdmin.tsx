import Link from "next/link";
import type { ReactNode } from "react";
import DeconnexionInactivite from "@/components/DeconnexionInactivite";
import Entete from "@/components/Entete";
import PiedDePage from "@/components/PiedDePage";
import { reglages } from "@/lib/serveur/reglages";

const PAGES = [
  ["/administration", "Vue d’ensemble"],
  ["/administration/parametres", "Paramètres"],
  ["/administration/comptes", "Comptes"],
  ["/administration/contenu", "Contenu"],
  ["/administration/journal", "Journal"],
];

export default async function CadreAdmin({ page, titre, texte, children }: { page: string; titre: string; texte?: string; children: ReactNode }) {
  const { inactiviteMinutes } = await reglages();
  return (
    <>
      <Entete />
      <DeconnexionInactivite minutes={inactiviteMinutes} />
      <main>
        <div className="band field stack-y">
          <nav className="onglets" aria-label="Administration">
            {PAGES.map(([href, nom]) => (
              <Link key={href} href={href} prefetch={false} aria-current={href === page ? "page" : undefined}>
                {nom}
              </Link>
            ))}
          </nav>
          <h1>{titre}</h1>
          {texte && <p>{texte}</p>}
        </div>
        {children}
      </main>
      <PiedDePage />
    </>
  );
}
