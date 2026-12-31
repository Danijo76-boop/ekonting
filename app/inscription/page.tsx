import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Entete from "@/components/Entete";
import PiedDePage from "@/components/PiedDePage";
import { Inscription } from "@/components/Formulaires";
import { suiteSure } from "@/lib/acces";
import { compteCourant } from "@/lib/serveur/auth";
import { otpActif, telephonePossible } from "@/lib/serveur/otp";
import { reglages } from "@/lib/serveur/reglages";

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
          {(await reglages()).inscriptionsOuvertes ? (
            <Inscription suite={suite} telephone={otpActif() && telephonePossible()} />
          ) : (
            <div className="stack-y">
              <h1>Inscriptions fermées</h1>
              <p>Vous ne pouvez pas créer de compte pour le moment. Si vous en avez déjà un, connectez-vous.</p>
              <div>
                <a className="btn go" href="/connexion">
                  Se connecter
                </a>
              </div>
            </div>
          )}
        </div>
      </main>
      <PiedDePage />
    </>
  );
}
