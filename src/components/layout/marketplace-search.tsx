"use client";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { browseHref, readFilters } from "@/lib/listing-query";

export function MarketplaceSearch() {
  const router = useRouter();
  return (
    <form
      className="search"
      action="/"
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        const { pathname, search } = window.location;
        const browsing = pathname === "/" || pathname.startsWith("/category/");
        const params = new URLSearchParams(browsing ? search : "");
        params.set(
          "q",
          String(new FormData(event.currentTarget).get("q") ?? ""),
        );
        router.push(
          browseHref(
            browsing ? pathname : "/",
            readFilters(Object.fromEntries(params)),
            params.get("view") === "saved",
          ),
        );
      }}
    >
      <Search size={19} />
      <input
        type="search"
        name="q"
        aria-label="Search Marketplace"
        placeholder="Search Marketplace"
        onPointerDown={(event) => {
          event.currentTarget.dataset.pointerFocus = "";
        }}
        onPointerCancel={(event) => {
          delete event.currentTarget.dataset.pointerFocus;
        }}
        onBlur={(event) => {
          delete event.currentTarget.dataset.pointerFocus;
        }}
      />
    </form>
  );
}
