import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import "../../create/selling.css";

export default function MissingListing() {
  return (
    <main className="sell-shell">
      <Link href="/" className="sell-back">
        <ArrowLeft size={16} /> Browse listings
      </Link>
      <h1>Listing unavailable</h1>
      <p>
        This item may have been removed. Browse the marketplace for other
        listings.
      </p>
    </main>
  );
}
