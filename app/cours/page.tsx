import type { Metadata } from "next";
import Script from "next/script";
import { redirect } from "next/navigation";
import Annonce from "@/components/Annonce";
import DeconnexionInactivite from "@/components/DeconnexionInactivite";
import { Marque } from "@/components/Ekonting";
import PiedDePage from "@/components/PiedDePage";
import { versConnexion } from "@/lib/acces";
import { etatPremium } from "@/lib/serveur/abonnement";
import { compteCourant } from "@/lib/serveur/auth";
import { ecransCours } from "@/lib/serveur/ecrans";
import { reglages } from "@/lib/serveur/reglages";

export const metadata: Metadata = { title: "Mon cours" };

export default async function Page() {
  const moi = await compteCourant();
  if (!moi) redirect(versConnexion("/cours"));
  const [{ premium }, { inactiviteMinutes, pdfMention }] = await Promise.all([etatPremium(moi.id), reglages()]);
  return (
    <div className="appli" data-mention={pdfMention}>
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
      <Annonce />
      <p className="band" id="chargement">
        Chargement du cours…
      </p>
      <main suppressHydrationWarning dangerouslySetInnerHTML={{ __html: ecransCours(premium) }} />
      <footer className="soft" id="sync" suppressHydrationWarning>
        Votre progression est enregistrée sur votre compte.
      </footer>
      <PiedDePage />
      <DeconnexionInactivite minutes={inactiviteMinutes} />
      <Script type="module" src="/js/cours.js" strategy="afterInteractive" crossOrigin="anonymous" />
    </div>
  );
}
