import type { Metadata } from "next";
import "@fontsource/caveat/latin-600.css";
import "@fontsource/figtree/latin-400.css";
import "@fontsource/figtree/latin-600.css";
import "@fontsource/gabarito/latin-600.css";
import "@fontsource/gabarito/latin-800.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Ekonting, la guitare pas à pas", template: "%s, Ekonting" },
  description: "Apprenez la guitare 20 minutes par jour : programme de 8 semaines, accords, rythme, partitions et accordeur.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
