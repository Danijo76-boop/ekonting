import "server-only";
import { NextResponse } from "next/server";
import type { Utilisateur } from "@prisma/client";
import { compteCourant, memeOrigine } from "./auth";
import { avecJournal } from "./journal";
import { freiner, LIMITES, lireJson } from "./securite";

export const refus = (erreur: string, status = 400) => NextResponse.json({ erreur }, { status });

/* Route qui modifie des données : vérifie, dans l'ordre, que la requête vient du site, que la personne est connectée,
   qu'elle n'envoie pas trop de requêtes et que le corps est lisible. */
export const ecriture = (nom: string, action: (compte: Utilisateur, corps: Record<string, unknown>, requete: Request) => Promise<Response>, tailleMax?: number) =>
  avecJournal(nom, async (requete: Request) => {
    if (!(await memeOrigine())) return refus("Requête refusée.", 403);
    const compte = await compteCourant();
    if (!compte) return refus("Connexion requise.", 401);
    if (await freiner(`ecriture:${compte.id}`, LIMITES.ecriture)) return refus("Trop de requêtes. Réessayez dans quelques minutes.", 429);
    const corps = await lireJson(requete, tailleMax);
    if (!corps) return refus("Demande illisible.");
    return action(compte, corps, requete);
  });

/* Même chose, réservée aux administrateurs. */
export const administrer = (nom: string, action: (compte: Utilisateur, corps: Record<string, unknown>) => Promise<Response>) =>
  ecriture(nom, async (moi, corps) => (moi.role === "admin" ? action(moi, corps) : refus("Réservé aux administrateurs.", 403)));
