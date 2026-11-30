import { LoaderCircle } from "lucide-react";
import "../../create/selling.css";

export default function LoadingListing() {
  return (
    <main className="sell-shell">
      <p className="sell-meta" role="status">
        <LoaderCircle className="sell-spin" size={18} /> Loading listing…
      </p>
    </main>
  );
}
