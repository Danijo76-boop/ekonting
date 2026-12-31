# Ekonting, la guitare pas à pas

L’ekonting est le luth à trois cordes des Diolas de Casamance. Le site porte son nom.

Cours de guitare pour débuter : programme de 8 semaines, accords, rythme, gammes, partitions et accordeur. Compte gratuit, puis Premium par abonnement (Wave).

Next.js 15, PostgreSQL, Prisma. Le site a ses propres comptes et sa propre base.

## Lancer en local

Il faut Node 22 et une base PostgreSQL.

```bash
cp .env.example .env   # puis renseignez DATABASE_URL
npm install
npm run db:migrer
npm run db:contenu
npm run dev
```

Sans aucune clé, les codes de connexion s'affichent à l'écran et le paiement est simulé.

## Où se trouve quoi

| Quoi | Où |
| --- | --- |
| Modèle de données | `prisma/schema.prisma` |
| Contenu du cours, gratuit ou Premium | `prisma/contenu.mjs`, puis `npm run db:contenu` |
| Prix, formules, réglages du site, comptes | écran `/administration`, `lib/serveur/reglages.ts`, `lib/serveur/administration.ts` |
| Paroles sous les notes, lecture des paroles d'un PDF ou d'une photo | `public/js/paroles.js`, `public/js/texte-image.js`, `public/lib/tesseract` |
| Impression en PDF | `public/js/impression.js` |
| Qui a droit à quoi | `lib/serveur/cours.ts` |
| Abonnement et paiement | `lib/serveur/abonnement.ts`, `lib/serveur/wave.ts` |
| Connexion, codes, limites d'essais | `lib/serveur/auth.ts`, `otp.ts`, `securite.ts` |
| Écrans du cours | `lib/serveur/ecrans.ts` (balisage), `public/js/cours.js` (interactions) |

## Règles à garder

- Le contenu Premium n'est envoyé qu'aux abonnés, par `/api/cours`. N'importez jamais `prisma/contenu.mjs` dans une page. Le jeu des notes du manche est la seule exception : son code est dans la page et seul son bouton est fermé.
- Un prix est toujours lu dans la base et un paiement toujours relu chez Wave avant d'ouvrir l'accès.
- Un compte qui a ouvert un paiement est vidé de ses données personnelles, pas supprimé : la comptabilité garde le montant.

## Tests

```bash
npm run types && npm run lint && npm test
```

Les tests d'intégration ont besoin de `DATABASE_URL`. **Utilisez une base jetable, jamais celle de production.** Sans cette variable, ils sont ignorés.

## Mise en ligne

Sur Vercel, le script `vercel-build` applique les migrations et charge le contenu. À prévoir :

1. une base PostgreSQL : `DATABASE_URL` ;
2. l'adresse du site : `APP_URL` ;
3. un moyen d'envoyer les codes, l'email suffit : `RESEND_API_KEY` et `EMAIL_EXPEDITEUR` ;
4. une clé Wave Business : `WAVE_API_KEY`, et la notification `https://votre-site/api/paiements/wave` avec son secret `WAVE_WEBHOOK_SECRET`. Faites un vrai paiement d'essai : les échanges avec Wave n'ont été testés qu'avec une fausse API.
