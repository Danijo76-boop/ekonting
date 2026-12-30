import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Entete from "@/components/Entete";
import PiedDePage from "@/components/PiedDePage";
import { Inscription } from "@/components/Formulaires";
import { suiteSure } from "@/lib/acces";
import { compteCourant } from "@/lib/serveur/auth";
import { otpActif, telephonePossible } from "@/lib/serveur/otp";

export const metadata: Metadata = { title: "Créer un compte" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const p = await searchParams;
  const suite = suiteSure(p.suite);
  if (await compteCourant()) redirect(suite);
  return (
    <>
      <Entete />
      <main className="band field acces">
        <div className="etroit clair">
          <Inscription suite={suite} telephone={otpActif() && telephonePossible()} />
        </div>
      </main>
      <PiedDePage />
    </>
  );
}
