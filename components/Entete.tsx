import { compteCourant } from "@/lib/serveur/auth";

export default async function Entete() {
  const moi = await compteCourant();
  return (
    <header className="haut">
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- le cours a son propre script : on y entre par un chargement complet */}
      <a className="marque" href="/">
        Ekonting
      </a>
      <div className="liens">
        <a className="facultatif" href="/abonnement">
          Premium
        </a>
        <a href={moi ? "/compte" : "/connexion"}>{moi ? "Compte" : "Se connecter"}</a>
        <a className="btn go" href={moi ? "/cours" : "/inscription"}>
          {moi ? "Mon cours" : "Créer un compte"}
        </a>
      </div>
    </header>
  );
}
