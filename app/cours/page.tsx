import type { Metadata } from "next";
import Script from "next/script";
import { redirect } from "next/navigation";
import DeconnexionInactivite from "@/components/DeconnexionInactivite";
import { Marque } from "@/components/Ekonting";
import PiedDePage from "@/components/PiedDePage";
import { versConnexion } from "@/lib/acces";
import { etatPremium } from "@/lib/serveur/abonnement";
import { compteCourant } from "@/lib/serveur/auth";
import { ecransCours } from "@/lib/serveur/ecrans";

export const metadata: Metadata = { title: "Mon cours" };

export default async function Page() {
  const moi = await compteCourant();
  if (!moi) redirect(versConnexion("/cours"));
  const { premium } = await etatPremium(moi.id);
  return (
    <div className="appli">
      <header className="haut field">
        <b className="marque">
          <Marque />
          Ekonting
        </b>
        <nav id="nav" aria-label="Sections" suppressHydrationWarning />
        <button id="mini" aria-pressed="false" suppressHydrationWarning>
          Métronome
        </button>
        <a id="compte" href="/compte">
          Compte
        </a>
      </header>
      <p className="band" id="chargement">
        Chargement du cours…
      </p>
      <main suppressHydrationWarning dangerouslySetInnerHTML={{ __html: ecransCours(premium) }} />
      <footer className="soft" id="sync" suppressHydrationWarning>
        Votre progression est enregistrée sur votre compte.
      </footer>
      <PiedDePage />
      <DeconnexionInactivite />
      <Script type="module" src="/js/cours.js" strategy="afterInteractive" crossOrigin="anonymous" />
    </div>
  );
}
