export default function NotFound() {
  return (
    <main className="band field stack-y plein">
      <h1>Cette page n’existe pas</h1>
      <div>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="btn go" href="/">
          Retour à l’accueil
        </a>
      </div>
    </main>
  );
}
