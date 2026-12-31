import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const developpement = process.env.NODE_ENV !== "production";

// Le navigateur ne charge que les fichiers du site. Les scripts en ligne restent permis car Next.js en a besoin ;
// en développement, le rechargement à chaud demande en plus « unsafe-eval » et les WebSockets.
const csp = [
  "default-src 'self'",
  // « wasm-unsafe-eval » : la lecture des paroles dans une image (public/js/texte-image.js), seulement du calcul, jamais du script.
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${developpement ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  `connect-src 'self'${developpement ? " ws: wss:" : ""}`,
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // APP_URL en http (essai local de la version de production) : pas de passage forcé en HTTPS.
  ...(developpement || process.env.APP_URL?.startsWith("http://") ? [] : ["upgrade-insecure-requests"]),
].join("; ");

/** @type {import('next').NextConfig} */
const config = {
  // Dossier de compilation modifiable : permet de compiler sans gêner le serveur de développement.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  outputFileTracingRoot: dirname(fileURLToPath(import.meta.url)),
  poweredByHeader: false,
  headers: async () => [
    {
      source: "/:chemin*",
      headers: [
        { key: "Content-Security-Policy", value: csp },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        // Le micro sert à l'accordeur ; le son est analysé dans le navigateur et n'est jamais envoyé.
        { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), payment=(), usb=()" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ...(developpement ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
      ],
    },
  ],
};

export default config;
