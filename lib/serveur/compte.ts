import "server-only";
import { randomBytes } from "crypto";
import type { Utilisateur } from "@prisma/client";
import { hacherMotDePasse } from "./auth";
import { db } from "./db";
import { log } from "./journal";

// Supprime un compte. S'il a déjà ouvert un paiement, la ligne est gardée pour la comptabilité mais vidée de toute donnée personnelle.
export async function supprimerCompte(compte: Utilisateur) {
  const { id } = compte;
  const empreinte = await hacherMotDePasse(randomBytes(32).toString("base64url"));
  const garde = await db.$transaction(async (tx) => {
    const lignes = (await tx.paiement.count({ where: { utilisateurId: id } })) + (await tx.abonnement.count({ where: { utilisateurId: id } }));
    if (!lignes) {
      await tx.utilisateur.delete({ where: { id } });
      return false;
    }
    for (const suppression of [
      tx.session.deleteMany({ where: { utilisateurId: id } }),
      tx.defiOTP.deleteMany({ where: { utilisateurId: id } }),
      tx.progression.deleteMany({ where: { utilisateurId: id } }),
      tx.scoreChangement.deleteMany({ where: { utilisateurId: id } }),
      tx.jourPratique.deleteMany({ where: { utilisateurId: id } }),
      tx.partitionPerso.deleteMany({ where: { utilisateurId: id } }),
    ])
      await suppression;
    await tx.utilisateur.update({
      where: { id },
      data: {
        email: `supprime-${id}@compte.invalid`,
        nom: "Compte supprimé",
        motDePasseHash: empreinte,
        whatsapp: null,
        suspendu: true,
        derniereConnexion: null,
      },
    });
    return true;
  });
  await db.tentative.deleteMany({ where: { cle: { contains: compte.email } } }).catch(() => {});
  log.audit("Compte supprimé à la demande de l'élève", { utilisateurId: id, anonymise: garde });
}
