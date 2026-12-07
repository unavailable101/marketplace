"use client";
import { Suspense, use, useEffect, useRef } from "react";
import { SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  browseHref,
  readFilters,
  sortLabels,
  type ListingFilters,
} from "@/lib/listing-query";

export function ListingFilterForm({
  filters,
  locations,
  path,
  saved,
}: {
  filters: ListingFilters;
  locations: Promise<string[]>;
  path: string;
  saved: boolean;
}) {
  const router = useRouter();
  const resetHref = browseHref(path, readFilters({ q: filters.q }), saved);
  const disclosure = useRef<HTMLDetailsElement>(null);
  function apply(href: string) {
    if (disclosure.current) {
      disclosure.current.open = false;
      disclosure.current.querySelector("summary")?.focus();
    }
    router.push(href, { scroll: false });
  }
  useEffect(() => {
    function dismiss(event: PointerEvent) {
      const panel = disclosure.current;
      if (panel?.open && !panel.contains(event.target as Node))
        panel.open = false;
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, []);
  const activeCount = [
    filters.location,
    filters.minPrice || filters.maxPrice,
    filters.sort !== "newest",
    filters.hideSold,
  ].filter(Boolean).length;
  return (
    <details
      ref={disclosure}
      className="filter-disclosure"
      onKeyDown={(event) => {
        if (event.key === "Escape" && event.currentTarget.open) {
          event.currentTarget.open = false;
          event.currentTarget.querySelector("summary")?.focus();
        }
      }}
      onBlur={(event) => {
        if (
          event.relatedTarget &&
          !event.currentTarget.contains(event.relatedTarget)
        )
          event.currentTarget.open = false;
      }}
    >
      <summary>
        <SlidersHorizontal size={16} aria-hidden="true" />
        Filters
        {activeCount > 0 && (
          <span aria-label={activeCount + " active selections"}>
            {activeCount}
          </span>
        )}
      </summary>
      <form
        key={browseHref(path, filters, saved)}
        action={path}
        className="browse-filters"
        aria-label="Listing filters"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const min = form.elements.namedItem("minPrice") as HTMLInputElement;
          const max = form.elements.namedItem("maxPrice") as HTMLInputElement;
          if (min.value && max.value && +min.value > +max.value) {
            max.setCustomValidity(
              "Maximum price must be at least the minimum price.",
            );
            max.reportValidity();
            return;
          }
          const next = readFilters(
            Object.fromEntries(new FormData(form).entries()) as Record<
              string,
              string
            >,
          );
          apply(browseHref(path, next, saved));
        }}
        onInput={(event) =>
          (
            event.currentTarget.elements.namedItem(
              "maxPrice",
            ) as HTMLInputElement
          ).setCustomValidity("")
        }
      >
        {filters.q && <input type="hidden" name="q" value={filters.q} />}
        {saved && <input type="hidden" name="view" value="saved" />}
        <Suspense
          fallback={
            <label>
              Pickup location
              <input type="hidden" name="location" value={filters.location} />
              <select disabled>
                <option>{filters.location || "Loading locations…"}</option>
              </select>
            </label>
          }
        >
          <LocationField locations={locations} selected={filters.location} />
        </Suspense>
        <label>
          Min price ($)
          <input
            type="number"
            name="minPrice"
            min="0"
            max="99999999.99"
            step="0.01"
            placeholder="0"
            defaultValue={filters.minPrice}
          />
        </label>
        <label>
          Max price ($)
          <input
            type="number"
            name="maxPrice"
            min="0"
            max="99999999.99"
            step="0.01"
            placeholder="Any"
            defaultValue={filters.maxPrice}
          />
        </label>
        <label>
          Sort by
          <select name="sort" defaultValue={filters.sort}>
            {Object.entries(sortLabels).map(([key, label]) => (
              <option value={key} key={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="hide-sold">
          <input type="checkbox" name="hideSold" value="1" defaultChecked={filters.hideSold === "1"} />
          Hide sold items
        </label>
        <div className="filter-actions">
          {resetHref !== browseHref(path, filters, saved) && (
            <Link
              href={resetHref}
              onNavigate={(event) => {
                event.preventDefault();
                apply(resetHref);
              }}
            >
              Reset filters
            </Link>
          )}
          <Button type="submit">Apply filters</Button>
        </div>
      </form>
    </details>
  );
}

function LocationField({
  locations,
  selected,
}: {
  locations: Promise<string[]>;
  selected: string;
}) {
  const choices = [...use(locations)];
  const current =
    choices.find((value) => value.toLowerCase() === selected.toLowerCase()) ||
    selected;
  if (current && !choices.includes(current)) choices.push(current);

  return (
    <label>
      Pickup location
      <select name="location" defaultValue={current}>
        <option value="">All locations</option>
        {choices.map((name) => (
          <option key={name}>{name}</option>
        ))}
      </select>
    </label>
  );
}
