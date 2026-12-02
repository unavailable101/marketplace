"use client";
import { useEffect, useRef } from "react";
import { SlidersHorizontal } from "lucide-react";
import Link from "next/link";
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
  onNavigate,
}: {
  filters: ListingFilters;
  locations: string[];
  path: string;
  saved: boolean;
  onNavigate: (href: string) => void;
}) {
  const choices = [...locations];
  const current =
    choices.find(
      (value) => value.toLowerCase() === filters.location.toLowerCase(),
    ) || filters.location;
  if (current && !choices.includes(current)) choices.push(current);
  const resetHref = browseHref(path, readFilters({ q: filters.q }), saved);
  const disclosure = useRef<HTMLDetailsElement>(null);
  function apply(href: string) {
    if (disclosure.current) {
      disclosure.current.open = false;
      disclosure.current.querySelector("summary")?.focus();
    }
    onNavigate(href);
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
        <label>
          Pickup location
          <select name="location" defaultValue={current}>
            <option value="">All locations</option>
            {choices.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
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
