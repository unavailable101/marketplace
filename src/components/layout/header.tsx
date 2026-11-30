import Link from "next/link";
import { Store, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
export function Header() {
  return (
    <header className="topbar">
      <Link className="brand" href="/">
        <span className="brandmark">
          <Store size={26} />
        </span>
        Marketplace
      </Link>
      <form className="search" action="/" role="search">
        <Search size={19} />
        <input
          type="search"
          name="q"
          aria-label="Search Marketplace"
          placeholder="Search Marketplace"
        />
      </form>
      <Button asChild>
        <Link href="/create">
          <Plus size={18} />
          Create listing
        </Link>
      </Button>
    </header>
  );
}
