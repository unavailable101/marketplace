import { MarketplaceSearch } from "./marketplace-search";
import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
export function Header() {
  return (
    <header className="topbar">
      <Link className="brand" href="/">
        <Image src="/icon.svg" alt="" width={39} height={39} />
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
