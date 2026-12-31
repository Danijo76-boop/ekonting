"use client";
import { useEffect, useRef, useState } from "react";
import { appeler } from "@/lib/client";
import { AVERTISSEMENT_SECONDES, SIGNAL_ACTIVITE_MS } from "@/lib/inactivite";

/* Déconnexion après une période sans activité (délai : un réglage du site). Présent sur les pages réservées aux comptes.
   L'activité est partagée entre les onglets ouverts : bouger dans l'un garde la session ouverte dans tous.
   Une minute avant l'échéance, une fenêtre propose de rester connecté ; sans réponse, la session est fermée. */

const CLE = "guitare_activite";
const EVENEMENTS = ["pointerdown", "pointermove", "keydown", "wheel", "scroll", "touchstart", "guitare:activite"] as const;

function lireStockee(): number {
  try {
    return Number(localStorage.getItem(CLE)) || 0;
  } catch {
    return 0;
  }
}

export default function DeconnexionInactivite({ minutes }: { minutes: number }) {
  const [restant, setRestant] = useState<number | null>(null);
  const derniere = useRef(0);
  const dernierSignal = useRef(0);
  const fermeture = useRef(false);

  useEffect(() => {
    const delaiMs = minutes * 60_000;
    fermeture.current = false;
    derniere.current = Math.max(Date.now(), lireStockee());
    dernierSignal.current = Date.now();
    let avertissement = false;

    const noter = (maintenant: number) => {
      derniere.current = maintenant;
      try {
        localStorage.setItem(CLE, String(maintenant));
      } catch {
        /* stockage indisponible : l'onglet suit son activité seul */
      }
      // Signal au serveur, au plus toutes les deux minutes ; il confirme aussi que la session est toujours ouverte.
      if (maintenant - dernierSignal.current > SIGNAL_ACTIVITE_MS) {
        dernierSignal.current = maintenant;
        void appeler("POST", "/api/activite", {}).then((r) => {
          if (!r.ok && r.status === 401) void fermer();
        });
      }
    };

    const activite = () => {
      // Pendant l'avertissement, seul le bouton « Rester connecté » prolonge la session.
      if (avertissement) return;
      const maintenant = Date.now();
      if (maintenant - derniere.current > 5_000) noter(maintenant);
    };

    async function fermer() {
      if (fermeture.current) return;
      fermeture.current = true;
      await appeler("POST", "/api/auth/deconnexion");
      const suite = window.location.pathname + window.location.search;
      window.location.assign(`/connexion?raison=inactivite&suite=${encodeURIComponent(suite)}`);
    }

    const verifier = () => {
      const inactif = Date.now() - Math.max(derniere.current, lireStockee());
      const reste = Math.ceil((delaiMs - inactif) / 1000);
      if (reste <= 0) {
        setRestant(null);
        fermer();
      } else if (reste <= AVERTISSEMENT_SECONDES) {
        avertissement = true;
        setRestant(reste);
      } else {
        avertissement = false;
        setRestant(null);
      }
    };

    const rester = () => {
      avertissement = false;
      dernierSignal.current = 0; // prolonge aussi la session côté serveur tout de suite
      noter(Date.now());
      setRestant(null);
    };
    window.addEventListener("guitare:rester-connecte", rester);
    window.addEventListener("guitare:deconnecter", fermer);
    for (const e of EVENEMENTS) window.addEventListener(e, activite, { passive: true });
    // Retour sur l'onglet ou réveil du téléphone : les minuteries ont pu être suspendues, on vérifie aussitôt.
    document.addEventListener("visibilitychange", verifier);
    const minuterie = setInterval(verifier, 1_000);
    return () => {
      window.removeEventListener("guitare:rester-connecte", rester);
      window.removeEventListener("guitare:deconnecter", fermer);
      for (const e of EVENEMENTS) window.removeEventListener(e, activite);
      document.removeEventListener("visibilitychange", verifier);
      clearInterval(minuterie);
      setRestant(null);
    };
  }, [minutes]);

  if (restant === null) return null;
  const rester = () => window.dispatchEvent(new Event("guitare:rester-connecte"));
  return (
    <div className="voile" role="alertdialog" aria-modal="true" aria-labelledby="inactivite-titre">
      <div className="stack-y">
        <h2 id="inactivite-titre">Toujours là ?</h2>
        <p>Sans activité, vous serez déconnecté dans {restant} s pour protéger votre compte.</p>
        <div className="row">
          <button className="go" onClick={rester} autoFocus>
            Rester connecté
          </button>
          <button onClick={() => window.dispatchEvent(new Event("guitare:deconnecter"))}>Me déconnecter</button>
        </div>
      </div>
    </div>
  );
}
