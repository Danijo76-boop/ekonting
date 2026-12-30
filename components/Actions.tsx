"use client";
import { useEffect, useState } from "react";
import { appeler } from "@/lib/client";

export function BoutonPayer({ formuleId, texte }: { formuleId: string; texte: string }) {
  const [erreur, setErreur] = useState("");
  const [occupe, setOccupe] = useState(false);
  return (
    <>
      <button
        className="go"
        disabled={occupe}
        onClick={async () => {
          setOccupe(true);
          const r = await appeler<{ lien: string }>("POST", "/api/paiements", { formuleId });
          if (r.ok) return window.location.assign(r.valeur.lien);
          if (r.status === 401) return window.location.assign("/connexion?suite=/abonnement");
          setErreur(r.erreur);
          setOccupe(false);
        }}
      >
        {texte}
      </button>
      <div role="alert">{erreur && <p className="erreur">{erreur}</p>}</div>
    </>
  );
}

export function BoutonSimuler({ id }: { id: string }) {
  const [erreur, setErreur] = useState("");
  return (
    <>
      <button
        className="go"
        onClick={async () => {
          const r = await appeler("POST", "/api/paiements/simulation", { id });
          if (r.ok) window.location.assign(`/paiement/retour?id=${encodeURIComponent(id)}`);
          else setErreur(r.erreur);
        }}
      >
        Confirmer le paiement simulé
      </button>
      <div role="alert">{erreur && <p className="erreur">{erreur}</p>}</div>
    </>
  );
}

// Page de retour : interroge le serveur, qui relit le paiement chez Wave, pendant une minute au plus.
export function SuiviPaiement({ id }: { id: string }) {
  const [etat, setEtat] = useState<"attente" | "paye" | "echec" | "long">("attente");
  useEffect(() => {
    let fini = false;
    let essais = 0;
    let minuterie: ReturnType<typeof setTimeout>;
    const lire = async () => {
      const r = await appeler<{ statut: string }>("GET", `/api/paiements/${encodeURIComponent(id)}`);
      if (fini) return;
      if (r.ok && r.valeur.statut === "paye") return setEtat("paye");
      if (r.ok ? r.valeur.statut !== "en_attente" : r.status === 404) return setEtat("echec");
      if (++essais >= 20) return setEtat("long");
      minuterie = setTimeout(lire, 3000);
    };
    void lire();
    return () => {
      fini = true;
      clearTimeout(minuterie);
    };
  }, [id]);
  const [titre, texte] = {
    attente: ["Vérification du paiement", "Nous demandons la confirmation à Wave. Cela prend quelques secondes."],
    paye: ["Premium est ouvert", "Merci. Tous les accords, les gammes et les partitions vous attendent."],
    echec: ["Le paiement n’a pas abouti", "Rien n’a été débité. Vous pouvez recommencer quand vous voulez."],
    long: ["Wave n’a pas encore confirmé", "Si vous avez payé, rechargez cette page dans quelques minutes. Sinon, vous pouvez recommencer."],
  }[etat];
  return (
    <div className="stack-y" aria-live="polite">
      <h1>{titre}</h1>
      <p>{texte}</p>
      {etat !== "attente" && (
        <div>
          <a className="btn go" href={etat === "paye" ? "/cours" : "/abonnement"}>
            {etat === "paye" ? "Aller au cours" : "Revenir aux formules"}
          </a>
        </div>
      )}
    </div>
  );
}

export const BoutonDeconnexion = () => (
  <button
    onClick={async () => {
      await appeler("POST", "/api/auth/deconnexion");
      window.location.assign("/");
    }}
  >
    Se déconnecter
  </button>
);

export function SupprimerCompte() {
  const [erreur, setErreur] = useState("");
  const [occupe, setOccupe] = useState(false);
  return (
    <details>
      <summary>
        <h3>Supprimer mon compte</h3>
      </summary>
      <form
        className="fiche"
        onSubmit={async (e) => {
          e.preventDefault();
          setOccupe(true);
          const r = await appeler("POST", "/api/compte/supprimer", { motDePasse: new FormData(e.currentTarget).get("motDePasse") });
          if (r.ok) return window.location.assign("/");
          setErreur(r.erreur);
          setOccupe(false);
        }}
      >
        <p>
          Votre progression est effacée et un abonnement en cours est perdu. C’est définitif. Seuls les paiements sont conservés pour la comptabilité, sans
          votre nom ni votre adresse.
        </p>
        <label className="champ">
          Votre mot de passe, pour confirmer
          <input name="motDePasse" type="password" autoComplete="current-password" required />
        </label>
        <div role="alert">{erreur && <p className="erreur">{erreur}</p>}</div>
        <div>
          <button disabled={occupe}>Supprimer définitivement mon compte</button>
        </div>
      </form>
    </details>
  );
}
