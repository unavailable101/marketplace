import Link from "next/link";
export default function NotFound() {
  return (
    <main className="empty">
      <h1>Page unavailable</h1>
      <p>This listing or category could not be found.</p>
      <Link href="/">Browse Marketplace</Link>
    </main>
  );
}
