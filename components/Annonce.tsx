import { reglages } from "@/lib/serveur/reglages";

// Message choisi par un administrateur, en haut de toutes les pages.
export default async function Annonce() {
  const { annonce } = await reglages();
  return annonce ? (
    <p className="annonce" role="status">
      {annonce}
    </p>
  ) : null;
}
