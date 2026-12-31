import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { FormulaireActivation } from "@/components/Administration";
import Entete from "@/components/Entete";
import PiedDePage from "@/components/PiedDePage";
import { versConnexion } from "@/lib/acces";
import { activationPossible } from "@/lib/serveur/administration";
import { compteCourant } from "@/lib/serveur/auth";

export const metadata: Metadata = { title: "Activer l’administration", robots: { index: false } };

export default async function Page() {
  const moi = await compteCourant();
  if (!moi) redirect(versConnexion("/activer-administration"));
  if (moi.role === "admin") redirect("/administration");
  if (!(await activationPossible())) notFound();
  return (
    <>
      <Entete />
      <main>
        <div className="band field stack-y">
          <h1>Activer l’administration</h1>
          <p>
            Le compte <strong>{moi.email}</strong> deviendra administrateur du site. Le code ne sert qu’une fois.
          </p>
          <FormulaireActivation />
        </div>
      </main>
      <PiedDePage />
    </>
  );
}
