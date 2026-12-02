import { MarketplaceSearch } from "./marketplace-search";
import Link from "next/link";
import { Store, Plus } from "lucide-react";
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
      <MarketplaceSearch />
      <Button asChild>
        <Link href="/create">
          <Plus size={18} />
          Create listing
        </Link>
      </Button>
    </header>
  );
}
