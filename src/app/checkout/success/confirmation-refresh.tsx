"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function ConfirmationRefresh() {
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();

  useEffect(() => {
    const timer = window.setInterval(() => router.refresh(), 3000);
    const stop = window.setTimeout(() => window.clearInterval(timer), 24_000);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(stop);
    };
  }, [router]);

  return (
    <Button type="button" variant="outline" disabled={refreshing}
      onClick={() => startTransition(() => router.refresh())}>
      {refreshing ? "Checking payment…" : "Refresh status"}
    </Button>
  );
}
