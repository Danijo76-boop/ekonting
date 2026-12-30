// Dessins du site : la calebasse de l'ekonting (corps en calebasse, table en peau tendue) et l'instrument entier.

const angle = (n: number, i: number) => (i * 2 * Math.PI) / n;
const point = (r: number, a: number) => `${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`;

// Frise de triangles gravée sur le bord de la calebasse (rayon 100).
const TRIANGLES = Array.from({ length: 36 }, (_, i) => {
  const a = angle(36, i);
  const d = Math.PI / 36;
  return `M${point(85.5, a - d)}L${point(94.5, a)}L${point(85.5, a + d)}Z`;
}).join("");
const CLOUS = Array.from({ length: 24 }, (_, i) => point(77, angle(24, i)).split(" "));

export const Calebasse = () => (
  <>
    <circle r="100" fill="#c97a10" />
    <circle r="98" fill="#f4ad27" />
    <path d={TRIANGLES} fill="#7a3a0c" />
    <circle r="82" fill="#d98b17" />
    <circle className="peau" r="80" fill="#fbe3ae" />
    {CLOUS.map(([x, y]) => (
      <circle key={`${x} ${y}`} cx={x} cy={y} r="1.5" fill="#7a3a0c" />
    ))}
  </>
);

export const Marque = () => (
  <svg className="sceau" viewBox="0 0 32 32" aria-hidden="true">
    <circle cx="16" cy="16" r="16" fill="#f4ad27" />
    <circle cx="16" cy="16" r="11.5" fill="#fbe3ae" />
    <path d="M12 0v24M16 0v24M20 0v24" stroke="#4a2419" strokeWidth="1.5" />
    <path d="M10 24h12" stroke="#4a2419" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

// L'ekonting : trois cordes, dont une courte attachée plus bas sur le manche.
export const Instrument = () => (
  <svg className="instrument" viewBox="0 0 760 240" role="img" aria-label="Ekonting : un long manche rond, une calebasse tendue de peau et trois cordes">
    <path d="M12 121H640" stroke="#4a2419" strokeWidth="17" strokeLinecap="round" />
    <path d="M12 117H640" stroke="#7d4527" strokeWidth="5" strokeLinecap="round" />
    <g transform="translate(610 120) scale(1.14)">
      <Calebasse />
    </g>
    <path d="M490 121H742" stroke="#4a2419" strokeWidth="13" strokeLinecap="round" opacity=".16" />
    <path d="M718 121H748" stroke="#4a2419" strokeWidth="15" strokeLinecap="round" />
    <g className="cordes">
      <path d="M60 114L662 106M92 121H662M330 128L662 136" stroke="#fff8e6" strokeWidth="2.2" />
      <path d="M60 114L662 106M92 121H662M330 128L662 136" stroke="#4a2419" strokeWidth="1.1" />
    </g>
    <path d="M662 121H736" stroke="#4a2419" strokeWidth="2" />
    {[60, 92, 330].map((x) => (
      <path key={x} d={`M${x} 110V132M${x + 6} 110V132`} stroke="#f4ad27" strokeWidth="4" />
    ))}
    <path d="M662 98V144" stroke="#4a2419" strokeWidth="9" strokeLinecap="round" />
  </svg>
);
