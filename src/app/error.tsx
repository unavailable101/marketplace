"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="empty">
      <h1>Couldn’t load Marketplace</h1>
      <button className="button button-primary" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
