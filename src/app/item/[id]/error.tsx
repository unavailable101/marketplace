"use client";

import { Button } from "@/components/ui/button";
import "../../create/selling.css";

export default function ListingError({ reset }: { reset: () => void }) {
  return (
    <main className="sell-shell">
      <h1>Couldn’t load this listing</h1>
      <Button type="button" onClick={reset}>
        Try again
      </Button>
    </main>
  );
}
