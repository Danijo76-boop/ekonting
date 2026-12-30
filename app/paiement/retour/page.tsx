import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SuiviPaiement } from "@/components/Actions";
import Entete from "@/components/Entete";

export const metadata: Metadata = { title: "Paiement" };

export default async function Page({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  if (typeof id !== "string") notFound();
  return (
    <>
      <Entete />
      <main className="band field acces">
        <div className="etroit clair">
          <SuiviPaiement id={id} />
        </div>
      </main>
    </>
  );
}
