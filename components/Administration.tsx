"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { appeler } from "@/lib/client";

// Envoie un changement, dit ce qui s'est passé et rafraîchit la page.
function useChangement() {
  const [message, setMessage] = useState<{ texte: string; erreur?: boolean } | null>(null);
  const [occupe, setOccupe] = useState(false);
  const page = useRouter();
  async function changer(methode: string, url: string, corps: unknown, bravo: string) {
    setOccupe(true);
    setMessage(null);
    const r = await appeler(methode, url, corps);
    setOccupe(false);
    setMessage(r.ok ? { texte: bravo } : { texte: r.erreur, erreur: true });
    if (r.ok) page.refresh();
    return r.ok;
  }
  return { changer, occupe, message: <div role="status">{message && <p className={message.erreur ? "erreur" : "info"}>{message.texte}</p>}</div> };
}

export type ChampReglage = { cle: string; nom: string; aide?: string; type: "texte" | "nombre" | "ouiNon"; valeur: string | number | boolean; min?: number; max?: number; unite?: string; saisie?: string };

export function FormulaireReglages({ groupes }: { groupes: { nom: string; champs: ChampReglage[] }[] }) {
  const { changer, occupe, message } = useChangement();
  const envoyer = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const valeurs = Object.fromEntries(
      groupes.flatMap((g) => g.champs).map((c) => [c.cle, c.type === "ouiNon" ? f.has(c.cle) : c.type === "nombre" ? Number(f.get(c.cle) || NaN) : String(f.get(c.cle) ?? "")]),
    );
    void changer("PUT", "/api/administration/reglages", { valeurs }, "Paramètres enregistrés. Ils sont en place sur tout le site en quelques secondes.");
  };
  return (
    <form className="stack-y" onSubmit={envoyer} noValidate>
      {groupes.map((g) => (
        <fieldset key={g.nom}>
          <legend>{g.nom}</legend>
          <div className="champs">
            {g.champs.map((c) =>
              c.type === "ouiNon" ? (
                <label className="goal" key={c.cle}>
                  <input type="checkbox" name={c.cle} defaultChecked={c.valeur as boolean} />
                  <span>
                    {c.nom}
                    {c.aide && <small>{c.aide}</small>}
                  </span>
                </label>
              ) : (
                <label className="champ" key={c.cle}>
                  {c.unite ? `${c.nom} (${c.unite})` : c.nom}
                  {c.type === "nombre" ? (
                    <input name={c.cle} type="number" inputMode="numeric" min={c.min} max={c.max} defaultValue={c.valeur as number} />
                  ) : (
                    <input name={c.cle} type={c.saisie ?? "text"} maxLength={c.max} defaultValue={c.valeur as string} />
                  )}
                  <small>{c.type === "nombre" ? `Entre ${c.min} et ${c.max}.` : c.aide}</small>
                </label>
              ),
            )}
          </div>
        </fieldset>
      ))}
      {message}
      <div>
        <button className="go" disabled={occupe}>
          Enregistrer les paramètres
        </button>
      </div>
    </form>
  );
}

export function FormulaireFormule({ f }: { f: { id: string; nom: string; prix: number; mois: number; active: boolean } }) {
  const { changer, occupe, message } = useChangement();
  return (
    <form
      className="stack-y carte"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        void changer("PUT", "/api/administration/formules", { id: f.id, nom: d.get("nom"), prix: Number(d.get("prix") || NaN), active: d.has("active") }, "Formule enregistrée.");
      }}
    >
      <h3>Accès de {f.mois} mois</h3>
      <label className="champ">
        Nom
        <input name="nom" defaultValue={f.nom} maxLength={60} />
      </label>
      <label className="champ">
        Prix en FCFA
        <input name="prix" type="number" inputMode="numeric" min={100} defaultValue={f.prix} />
      </label>
      <label className="goal">
        <input type="checkbox" name="active" defaultChecked={f.active} />
        En vente
      </label>
      {message}
      <div>
        <button disabled={occupe}>Enregistrer la formule</button>
      </div>
    </form>
  );
}

export function BoutonAcces({ id, titre, acces, fixe }: { id: string; titre: string; acces: "gratuit" | "premium"; fixe: boolean }) {
  const { changer, occupe, message } = useChangement();
  if (fixe) return <span className="soft">Toujours gratuit</span>;
  const autre = acces === "gratuit" ? "premium" : "gratuit";
  return (
    <>
      <button
        disabled={occupe}
        aria-label={`Rendre « ${titre} » ${autre === "gratuit" ? "gratuit" : "Premium"}`}
        onClick={() => changer("PUT", "/api/administration/contenus", { id, acces: autre }, "Changé.")}
      >
        Rendre {autre === "gratuit" ? "gratuit" : "Premium"}
      </button>
      {message}
    </>
  );
}

export function ActionsCompte({ c }: { c: { id: string; nom: string; admin: boolean; suspendu: boolean; moi: boolean; offert: boolean } }) {
  const { changer, occupe, message } = useChangement();
  const [mois, setMois] = useState(1);
  const agir = (action: string, question: string, bravo: string) => {
    if (confirm(question)) void changer("PUT", "/api/administration/comptes", { id: c.id, action, mois }, bravo);
  };
  return (
    <details>
      <summary>Gérer</summary>
      <div className="stack-y">
        <div className="row">
          <label className="champ">
            Mois offerts
            <select value={mois} onChange={(e) => setMois(+e.target.value)}>
              {[1, 2, 3, 6, 12].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <button disabled={occupe} onClick={() => agir("offrir", `Offrir ${mois} mois de Premium à ${c.nom} ?`, "Premium offert.")}>
            Offrir Premium
          </button>
          {c.offert && (
            <button disabled={occupe} onClick={() => agir("reprendre", `Arrêter l’accès offert à ${c.nom} ?`, "Accès offert arrêté.")}>
              Arrêter l’accès offert
            </button>
          )}
        </div>
        {!c.moi && (
          <div className="row">
            {c.admin ? (
              <button disabled={occupe} onClick={() => agir("retirer", `Retirer le rôle d’administrateur à ${c.nom} ?`, "Rôle retiré.")}>
                Retirer le rôle admin
              </button>
            ) : (
              !c.suspendu && (
                <button disabled={occupe} onClick={() => agir("nommer", `Nommer ${c.nom} administrateur ? Cette personne pourra tout changer ici.`, "Administrateur nommé.")}>
                  Nommer administrateur
                </button>
              )
            )}
            {c.suspendu ? (
              <button disabled={occupe} onClick={() => agir("reactiver", `Réactiver le compte de ${c.nom} ?`, "Compte réactivé.")}>
                Réactiver
              </button>
            ) : (
              !c.admin && (
                <button disabled={occupe} onClick={() => agir("suspendre", `Suspendre le compte de ${c.nom} ? Cette personne sera déconnectée.`, "Compte suspendu.")}>
                  Suspendre
                </button>
              )
            )}
          </div>
        )}
        {message}
      </div>
    </details>
  );
}

export function FormulaireActivation() {
  const [erreur, setErreur] = useState("");
  const [occupe, setOccupe] = useState(false);
  return (
    <form
      className="fiche"
      onSubmit={async (e) => {
        e.preventDefault();
        setOccupe(true);
        const r = await appeler("POST", "/api/administration/activer", { code: new FormData(e.currentTarget).get("code") });
        if (r.ok) return window.location.assign("/administration");
        setErreur(r.erreur);
        setOccupe(false);
      }}
    >
      <label className="champ">
        Code d’activation
        <input name="code" autoComplete="off" autoCapitalize="characters" spellCheck={false} required />
      </label>
      <div role="alert">{erreur && <p className="erreur">{erreur}</p>}</div>
      <button className="go" disabled={occupe}>
        Devenir administrateur
      </button>
    </form>
  );
}
