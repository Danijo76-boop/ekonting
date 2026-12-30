"use client";
import { useState, type FormEvent, type ReactNode } from "react";
import { appeler } from "@/lib/client";
import type { EtapeOTP } from "@/lib/serveur/otp";

type Reponse = { utilisateur?: unknown; otp?: EtapeOTP };
const NOMS = { whatsapp: "WhatsApp", sms: "SMS", email: "email" } as const;

const Erreur = ({ children }: { children: ReactNode }) => <div role="alert">{children && <p className="erreur">{children}</p>}</div>;

function ChampCode({ codeDemo }: { codeDemo?: string }) {
  return (
    <label className="champ">
      Code à 6 chiffres
      <input className="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus />
      {codeDemo && <small>Mode essai, aucun message n’est envoyé. Votre code : {codeDemo}</small>}
    </label>
  );
}

const ChampMotDePasse = ({ nouveau }: { nouveau?: boolean }) => (
  <label className="champ">
    {nouveau ? "Choisissez un mot de passe" : "Mot de passe"}
    <input name="motDePasse" type="password" autoComplete={nouveau ? "new-password" : "current-password"} minLength={nouveau ? 10 : undefined} required />
    {nouveau && <small>Au moins 10 caractères, avec une lettre et un chiffre.</small>}
  </label>
);

// Envoi commun aux formulaires : empêche le double envoi et affiche l'erreur du serveur.
function useEnvoi() {
  const [erreur, setErreur] = useState("");
  const [occupe, setOccupe] = useState(false);
  async function envoyer<T>(url: string, corps: unknown) {
    setOccupe(true);
    setErreur("");
    const r = await appeler<T>("POST", url, corps);
    if (!r.ok) setErreur(r.erreur);
    setOccupe(false);
    return r;
  }
  return { erreur, setErreur, occupe, envoyer };
}

const champs = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
};

// Deuxième étape de la connexion : numéro WhatsApp si besoin, puis code reçu.
function Verification({ depart, suite, recommencer }: { depart: EtapeOTP; suite: string; recommencer: (message: string) => void }) {
  const [etape, setEtape] = useState(depart);
  const [info, setInfo] = useState("");
  const { erreur, occupe, envoyer } = useEnvoi();

  const suivre = (r: Awaited<ReturnType<typeof envoyer<Reponse>>>, message = "") => {
    if (r.ok && r.valeur.utilisateur) window.location.assign(suite);
    else if (r.ok && r.valeur.otp) {
      setEtape(r.valeur.otp);
      setInfo(message);
    } else if (!r.ok && r.status === 410) recommencer(r.erreur);
  };
  const renvoyer = async (corps: object, message: string) => suivre(await envoyer<Reponse>("/api/auth/otp/envoyer", { defi: etape.defi, ...corps }), message);

  return (
    <div className="stack-y">
      <h1>{etape.etape === "numero" ? "Votre numéro WhatsApp" : "Vérifiez votre identité"}</h1>
      {etape.etape === "numero" ? (
        <form className="fiche" onSubmit={(e) => renvoyer({ numero: champs(e).numero }, "")}>
          <p>Il sert à recevoir un code à chaque connexion.</p>
          <label className="champ">
            Numéro
            <input name="numero" type="tel" autoComplete="tel" placeholder="77 123 45 67" required autoFocus />
          </label>
          <Erreur>{erreur}</Erreur>
          <button className="go" disabled={occupe}>
            Recevoir le code
          </button>
        </form>
      ) : (
        <form
          className="fiche"
          onSubmit={async (e) => {
            const { code } = champs(e);
            suivre(await envoyer<Reponse>("/api/auth/otp/verifier", { defi: etape.defi, code }));
          }}
        >
          <p>
            Un code vient d’être envoyé par {NOMS[etape.canal]} à {etape.destination}. Il expire dans 10 minutes.
          </p>
          <ChampCode key={etape.codeDemo} codeDemo={etape.codeDemo} />
          <div aria-live="polite">{info && <p>{info}</p>}</div>
          <Erreur>{erreur}</Erreur>
          <button className="go" disabled={occupe}>
            Valider le code
          </button>
        </form>
      )}
      <div className="row">
        {etape.etape === "code" && (
          <button className="lien" disabled={occupe} onClick={() => renvoyer({ canal: etape.canal }, "Un nouveau code est parti.")}>
            Renvoyer le code
          </button>
        )}
        {etape.autres.map((canal) => (
          <button key={canal} className="lien" disabled={occupe} onClick={() => renvoyer({ canal }, "Un nouveau code est parti.")}>
            Recevoir par {NOMS[canal]}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Connexion({ suite, inactivite }: { suite: string; inactivite: boolean }) {
  const [otp, setOtp] = useState<EtapeOTP | null>(null);
  const { erreur, setErreur, occupe, envoyer } = useEnvoi();
  const recommencer = (message: string) => {
    setOtp(null);
    setErreur(message);
  };
  if (otp) return <Verification depart={otp} suite={suite} recommencer={recommencer} />;
  return (
    <form
      className="fiche"
      onSubmit={async (e) => {
        const r = await envoyer<Reponse>("/api/auth/connexion", champs(e));
        if (r.ok && r.valeur.otp) setOtp(r.valeur.otp);
        else if (r.ok) window.location.assign(suite);
      }}
    >
      <h1>Se connecter</h1>
      {inactivite && <p className="info">Vous avez été déconnecté après un moment sans activité.</p>}
      <label className="champ">
        Adresse email
        <input name="email" type="email" autoComplete="email" required />
      </label>
      <ChampMotDePasse />
      <Erreur>{erreur}</Erreur>
      <button className="go" disabled={occupe}>
        Se connecter
      </button>
      <p>
        <a href="/mot-de-passe-oublie">Mot de passe oublié</a>
      </p>
      <p>
        Pas encore de compte ? <a href={`/inscription?suite=${encodeURIComponent(suite)}`}>Créez-le gratuitement</a>
      </p>
    </form>
  );
}

export function Inscription({ suite, telephone }: { suite: string; telephone: boolean }) {
  const [otp, setOtp] = useState<EtapeOTP | null>(null);
  const { erreur, setErreur, occupe, envoyer } = useEnvoi();
  if (otp)
    return (
      <Verification
        depart={otp}
        suite={suite}
        recommencer={() => {
          setOtp(null);
          setErreur("La vérification est annulée, mais votre compte existe : connectez-vous pour recevoir un nouveau code.");
        }}
      />
    );
  return (
    <form
      className="fiche"
      onSubmit={async (e) => {
        const r = await envoyer<Reponse>("/api/auth/inscription", champs(e));
        if (r.ok && r.valeur.otp) setOtp(r.valeur.otp);
        else if (r.ok) window.location.assign(suite);
      }}
    >
      <h1>Créer un compte</h1>
      <p>Gratuit, sans carte bancaire. Votre progression vous suit sur tous vos appareils.</p>
      <label className="champ">
        Nom complet
        <input name="nom" autoComplete="name" minLength={2} maxLength={100} required />
      </label>
      <label className="champ">
        Adresse email
        <input name="email" type="email" autoComplete="email" required />
      </label>
      {telephone && (
        <label className="champ">
          Numéro WhatsApp
          <input name="telephone" type="tel" autoComplete="tel" placeholder="77 123 45 67" required />
          <small>Il sert à recevoir votre code de connexion.</small>
        </label>
      )}
      <ChampMotDePasse nouveau />
      <Erreur>{erreur}</Erreur>
      <button className="go" disabled={occupe}>
        Créer mon compte
      </button>
      <p>
        Déjà un compte ? <a href={`/connexion?suite=${encodeURIComponent(suite)}`}>Connectez-vous</a>
      </p>
    </form>
  );
}

export function MotDePasseOublie() {
  const [demande, setDemande] = useState<{ email: string; defi: string; codeDemo?: string } | null>(null);
  const { erreur, occupe, envoyer } = useEnvoi();
  if (!demande)
    return (
      <form
        className="fiche"
        onSubmit={async (e) => {
          const { email } = champs(e);
          const r = await envoyer<{ defi: string; codeDemo?: string }>("/api/auth/mot-de-passe-oublie", { email });
          if (r.ok) setDemande({ email, ...r.valeur });
        }}
      >
        <h1>Mot de passe oublié</h1>
        <p>Nous vous envoyons un code pour en choisir un nouveau.</p>
        <label className="champ">
          Adresse email de votre compte
          <input key="email" name="email" type="email" autoComplete="email" required />
        </label>
        <Erreur>{erreur}</Erreur>
        <button className="go" disabled={occupe}>
          Recevoir le code
        </button>
        <p>
          <a href="/connexion">Retour à la connexion</a>
        </p>
      </form>
    );
  return (
    <form
      className="fiche"
      onSubmit={async (e) => {
        const r = await envoyer("/api/auth/mot-de-passe-oublie/valider", { ...champs(e), email: demande.email, defi: demande.defi });
        if (r.ok) window.location.assign("/cours");
      }}
    >
      <h1>Nouveau mot de passe</h1>
      <p>Si un compte existe pour {demande.email}, un code vient de partir sur le numéro vérifié du compte, ou par email.</p>
      <ChampCode codeDemo={demande.codeDemo} />
      <ChampMotDePasse nouveau />
      <Erreur>{erreur}</Erreur>
      <button className="go" disabled={occupe}>
        Enregistrer le mot de passe
      </button>
      <button type="button" className="lien" onClick={() => setDemande(null)}>
        Demander un nouveau code
      </button>
    </form>
  );
}
