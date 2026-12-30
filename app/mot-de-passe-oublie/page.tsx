import type { Metadata } from "next";
import Entete from "@/components/Entete";
import PiedDePage from "@/components/PiedDePage";
import { MotDePasseOublie } from "@/components/Formulaires";

export const metadata: Metadata = { title: "Mot de passe oublié" };

export default function Page() {
  return (
    <>
      <Entete />
      <main className="band field acces">
        <div className="etroit clair">
          <MotDePasseOublie />
        </div>
      </main>
      <PiedDePage />
    </>
  );
}
