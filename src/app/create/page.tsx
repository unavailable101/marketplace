import Link from "next/link";
import { ArrowLeft, ChevronRight, Tag } from "lucide-react";
import "./selling.css";

export default function CreatePage() {
  return (
    <main className="sell-shell sell-choose">
      <Link className="sell-back" href="/">
        <ArrowLeft size={16} /> Marketplace
      </Link>
      <h1>Choose listing type</h1>
      <Link className="sell-type" href="/create/item">
        <span className="sell-symbol">
          <Tag size={24} />
        </span>
        <span>
          <strong>Item for sale</strong>
          <small>List an item for local pickup.</small>
        </span>
        <ChevronRight size={20} />
      </Link>
      <Link className="sell-category mt-5 inline-block" href="/connect">
        Connect with Stripe
      </Link>
    </main>
  );
}
