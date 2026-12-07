"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

const time = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  second: "2-digit",
  timeZone: "UTC",
  timeZoneName: "short",
});

export function StatusRefresh({
  checkedAt,
  variant = "outline",
}: {
  checkedAt?: string;
  variant?: "default" | "outline";
}) {
  const router = useRouter();
  const [checking, startTransition] = useTransition();

  return (
    <div className="connect-refresh">
      <Button type="button" variant={variant} disabled={checking}
        onClick={() => startTransition(() => router.refresh())}>
        <RefreshCw className={checking ? "motion-safe:animate-spin" : ""} aria-hidden="true" />
        {checking ? "Checking Stripe…" : "Refresh status"}
      </Button>
      <span className="text-xs text-slate-600" role="status" aria-atomic="true">
        {checking ? "Checking for an update" : checkedAt && (
          <>Last checked <time dateTime={checkedAt}>{time.format(new Date(checkedAt))}</time></>
        )}
      </span>
    </div>
  );
}
