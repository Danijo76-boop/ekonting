import Script from "next/script";
import { Calebasse, Instrument } from "@/components/Ekonting";
import Entete from "@/components/Entete";
import PiedDePage from "@/components/PiedDePage";
import { fcfa } from "@/lib/dates";
import { formulesEnVente } from "@/lib/serveur/abonnement";
import { compteCourant } from "@/lib/serveur/auth";
import { db } from "@/lib/serveur/db";

// Mi mineur, le premier accord du cours : case et doigt par corde, de la plus aiguë (en haut) à la plus grave.
const CORDES = [
  { nom: "Mi aigu", note: 64 },
  { nom: "Si", note: 59 },
  { nom: "Sol", note: 55 },
  { nom: "Ré", note: 52, doigt: 3 },
  { nom: "La", note: 47, doigt: 2 },
  { nom: "Mi grave", note: 40 },
];

// Manche à jouer : glisser le doigt en travers des cordes les fait sonner.
const Manche = () => (
  <svg
    id="manche"
    className="manche"
    viewBox="0 0 1200 270"
    preserveAspectRatio="xMinYMid slice"
    role="group"
    aria-label="Manche de guitare à jouer, accord de Mi mineur"
  >
    <g className="calebasse">
      <g transform="translate(930 135) scale(3.6)">
        <Calebasse />
      </g>
      <rect x="1040" y="18" width="20" height="234" rx="8" fill="var(--wood)" />
    </g>
    <rect x="-1200" y="10" width="1960" height="250" rx="10" fill="var(--wood)" />
    <rect x="-1200" y="248" width="1950" height="12" rx="6" fill="var(--wood2)" />
    <rect x="60" y="8" width="12" height="254" rx="2" fill="#f4ecd9" />
    {[300, 520, 735].map((x) => (
      <rect key={x} x={x} y="10" width="5" height="250" fill="#d6d3cc" />
    ))}
    {[625].map((x) => (
      <circle key={x} cx={x} cy="135" r="11" fill="#e9e4d6" opacity=".6" />
    ))}
    {CORDES.map((c, i) => (
      <g key={c.nom} data-note={c.note} role="button" tabIndex={0} aria-label={`Corde de ${c.nom}`}>
        <rect y={i ? 12 + i * 41 : 0} width="1200" height={i % 5 ? 41 : 60} fill="transparent" />
        <line x1="-1200" x2="1050" y1={32 + i * 41} y2={32 + i * 41} stroke={i > 2 ? "#d9a04c" : "#efece2"} strokeWidth={2 + i * 0.7} />
        {c.doigt && (
          <>
            <circle cx="446" cy={32 + i * 41} r="19" fill="#f4ad27" />
            <text x="446" y={39 + i * 41} textAnchor="middle" fontSize="20" fontWeight="600" fill="#21120e">
              {c.doigt}
            </text>
          </>
        )}
      </g>
    ))}
  </svg>
);

export default async function Accueil() {
  const [moi, semaines, formules] = await Promise.all([
    compteCourant(),
    db.contenu.findMany({ where: { type: "semaine", publie: true }, orderBy: { ordre: "asc" }, select: { id: true, titre: true, acces: true } }),
    formulesEnVente(),
  ]);
  return (
    <>
      <Entete />
      <main>
        <div className="field hero">
          <div className="band stack-y">
            <h1>Jouez votre premier accord maintenant</h1>
            <p>
              Glissez le doigt en travers des cordes : c’est un Mi mineur, deux doigts suffisent. Huit semaines plus tard, à 20 minutes par jour, vous jouez une
              chanson entière.
            </p>
            <div className="row">
              <a className="btn go" href={moi ? "/cours" : "/inscription"}>
                {moi ? "Reprendre mon cours" : "Commencer gratuitement"}
              </a>
              <button id="gratter">Gratter l’accord</button>
            </div>
          </div>
          <Manche />
        </div>
        <div className="band stack-y">
          <h2>Le programme, semaine par semaine</h2>
          <ol className="weeks">
            {semaines.map((s, i) => (
              <li key={s.id} className={s.acces === "gratuit" ? "libre" : ""}>
                <b>{i + 1}</b>
                <span>
                  <strong>{s.titre}</strong>
                  <br />
                  {s.acces === "gratuit" ? "Gratuit" : "Premium"}
                </span>
              </li>
            ))}
          </ol>
        </div>
        <div className="band formules">
          <div className="formule">
            <h2>Gratuit</h2>
            <ul>
              <li>Les deux premières semaines, avec les accords Em et Am</li>
              <li>Au clair de la lune et l’Ode à la joie, en partition et tablature</li>
              <li>L’accordeur au micro, le métronome et le guide</li>
            </ul>
            <a className="btn" href={moi ? "/cours" : "/inscription"}>
              {moi ? "Reprendre mon cours" : "Commencer gratuitement"}
            </a>
          </div>
          <div className="formule field phare">
            <h2>Premium</h2>
            <ul>
              <li>Les 8 semaines, tous les accords et toutes les gammes</li>
              <li>Toutes les partitions et le jeu des notes du manche</li>
              <li>L’historique de vos séances et vos records</li>
            </ul>
            <p>
              {formules.map((f) => `${fcfa(f.prix)} ${f.mois === 1 ? "par mois" : f.mois === 12 ? "par an" : `pour ${f.mois} mois`}`).join(" ou ")}, sans
              prélèvement automatique.
            </p>
            <a className="btn go" href="/abonnement">
              Voir les formules
            </a>
          </div>
        </div>
        <div className="band choeur">
          <figure className="icone">
            {/* eslint-disable-next-line @next/next/no-img-element -- sert aussi de texture à l'animation */}
            <img src="/images/christ-icone.webp" width="826" height="980" loading="lazy" alt="Icône ancienne du Christ, entouré de saints, un livre ouvert à la main" />
            <canvas width="826" height="980" aria-hidden="true" />
            <button hidden>Arrêter l’animation</button>
          </figure>
          <div className="stack-y">
            <h2>Les chants de votre chorale, voix par voix</h2>
            <p>
              Déposez une partition : Ekonting retrouve le soprano, l’alto, le ténor et la basse, les chante pour vous et écrit la tablature de guitare. À chaque
              mesure, une couleur montre qui chante.
            </p>
            <div className="row">
              <a className="btn go" href="/cours#dechiffrer">
                Déchiffrer une partition
              </a>
            </div>
          </div>
        </div>
        <div className="band field stack-y origine">
          <Instrument />
          <div className="stack-y">
            <h2>Pourquoi Ekonting ?</h2>
            <p>
            L’ekonting est le luth à trois cordes des Diolas de Casamance. Bien avant les méthodes écrites, on l’apprenait en écoutant et en jouant avec les autres. Ce cours de guitare porte son nom
            pour garder cet esprit : écouter, essayer, transmettre.
            </p>
          </div>
        </div>
      </main>
      <PiedDePage />
      <Script type="module" src="/js/accueil.js" strategy="afterInteractive" crossOrigin="anonymous" />
      <Script type="module" src="/js/icone.js" strategy="afterInteractive" crossOrigin="anonymous" />
    </>
  );
}
