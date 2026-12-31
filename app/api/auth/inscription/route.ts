import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/serveur/db";
import { adresseClient, emailValide, hacherMotDePasse, memeOrigine, normaliserEmail, ouvrirSession, versSession } from "@/lib/serveur/auth";
import { avecJournal, log } from "@/lib/serveur/journal";
import { otpActif, ouvrirDefi, telephonePossible } from "@/lib/serveur/otp";
import { reglages } from "@/lib/serveur/reglages";
import { refus } from "@/lib/serveur/route";
import { normaliserNumero } from "@/lib/serveur/whatsapp";
import { freiner, LIMITES, lireJson, refusMotDePasse } from "@/lib/serveur/securite";

// POST /api/auth/inscription  { nom, email, motDePasse, telephone }
// Avec la double vérification active, le compte ne s'ouvre qu'une fois le code saisi. Le numéro est obligatoire
// dès qu'un moyen d'envoi par téléphone est configuré ; avec l'email seul, il est facultatif.
async function post(requete: Request) {
  if (!(await memeOrigine())) return refus("Requête refusée.", 403);
  const ip = await adresseClient();
  if (ip && (await freiner(`inscription:${ip}`, LIMITES.inscription))) return refus("Trop de tentatives. Réessayez dans quelques minutes.", 429);

  if (!(await reglages()).inscriptionsOuvertes) return refus("Les inscriptions sont fermées pour le moment.", 403);

  const corps = await lireJson(requete);
  const texte = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const nom = texte(corps?.nom);
  const email = normaliserEmail(texte(corps?.email));
  const motDePasse = typeof corps?.motDePasse === "string" ? corps.motDePasse : "";
  const saisie = texte(corps?.telephone).slice(0, 30);
  const numero = saisie ? normaliserNumero(saisie) : null;
  const avecOTP = otpActif();

  if (nom.length < 2 || nom.length > 100) return refus("Indiquez votre nom complet.");
  if (!emailValide(email)) return refus("Adresse email invalide.");
  if (saisie && !numero) return refus("Numéro WhatsApp invalide. Exemple : 77 123 45 67 ou +33 6 12 34 56 78.");
  if (avecOTP && telephonePossible() && !numero) return refus("Indiquez votre numéro WhatsApp : il sert à recevoir votre code de connexion.");
  const faiblesse = refusMotDePasse(motDePasse, email);
  if (faiblesse) return refus(faiblesse);

  try {
    const compte = await db.utilisateur.create({ data: { nom, email, motDePasseHash: await hacherMotDePasse(motDePasse) } });
    log.info("Compte créé", { utilisateurId: compte.id });
    if (avecOTP) {
      const defi = await ouvrirDefi(compte, "connexion", numero ?? undefined);
      return defi.ok ? NextResponse.json({ otp: defi.valeur }, { status: 201 }) : refus(defi.erreur, defi.status);
    }
    await ouvrirSession(compte.id);
    return NextResponse.json({ utilisateur: versSession(compte) }, { status: 201 });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      return refus("Un compte existe déjà avec cette adresse. Connectez-vous, ou utilisez « Mot de passe oublié » si vous ne vous en souvenez plus.", 409);
    log.erreur("POST /api/auth/inscription", e);
    return refus("Le service est momentanément indisponible.", 503);
  }
}

export const POST = avecJournal("POST /api/auth/inscription", post);
