import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BoutonSimuler } from "@/components/Actions";
import Entete from "@/components/Entete";
import PiedDePage from "@/components/PiedDePage";
import { fcfa } from "@/lib/dates";
import { compteCourant } from "@/lib/serveur/auth";
import { db } from "@/lib/serveur/db";
import { paiementSimule } from "@/lib/serveur/wave";

export const metadata: Metadata = { title: "Paiement simulé" };

// N'existe qu'en développement, sans clé Wave.
export default async function Page({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  const moi = await compteCourant();
  const p =
    paiementSimule() && moi && typeof id === "string"
      ? await db.paiement.findFirst({ where: { id, utilisateurId: moi.id }, include: { formule: true } })
      : null;
  if (!p) notFound();
  return (
    <>
      <Entete />
      <main className="band field acces">
        <div className="etroit clair stack-y">
          <h1>Paiement simulé</h1>
          <p>
            {p.formule.nom}, {fcfa(p.montant)}. Aucun argent ne circule : cette page remplace Wave pendant les essais.
          </p>
          <BoutonSimuler id={p.id} />
          <p>
            <a href="/abonnement">Annuler</a>
          </p>
        </div>
      </main>
      <PiedDePage />
    </>
  );
}
