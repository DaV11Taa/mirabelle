'use client'

/* Shown instead of an endless "…" when an admin page fails on the server.
   Bilingual, because the language cookie may be what we couldn't read. */
export default function AdminError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <main className="login">
      <div className="card" role="alert">
        <h1>რაღაც შეცდომა მოხდა</h1>
        <p className="lead">გვერდი ვერ ჩაიტვირთა. სცადეთ თავიდან; თუ შეცდომა განმეორდა, მიმართეთ დეველოპერს.</p>
        <h2 lang="en">Something went wrong</h2>
        <p className="lead" lang="en">
          The page couldn’t load. Try again; if it keeps happening, contact the developer.
        </p>
        {error.digest && <p className="hint">Code: {error.digest}</p>}
        <p className="pactions" style={{ marginTop: '1rem' }}>
          <button type="button" className="b" onClick={() => retry()}>
            თავიდან ცდა · Try again
          </button>
          <a className="b alt" href="/admin/login">
            შესვლა · Sign in
          </a>
        </p>
      </div>
    </main>
  )
}
