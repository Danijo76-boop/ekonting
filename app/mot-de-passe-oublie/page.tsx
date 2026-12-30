import type { Metadata } from "next";
import Entete from "@/components/Entete";
import { MotDePasseOublie } from "@/components/Formulaires";

export const metadata: Metadata = { title: "Mot de passe oublié" };

export default function Page() {
  return (
    <>
      <Entete />
      <main className="band">
        <div className="etroit">
          <MotDePasseOublie />
        </div>
      </main>
    </>
  );
}
