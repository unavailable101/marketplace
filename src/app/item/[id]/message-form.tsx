"use client";

import { useRef, useState, type FormEvent } from "react";
import { CheckCircle, LoaderCircle, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EmailDelivery } from "../../../../supabase/functions/_shared/seller-email";

const confirmations: Record<EmailDelivery, string> = {
  accepted: "Your message was saved and sent to the seller.",
  failed: "Your message was saved, but we couldn't email the seller.",
  sending: "Your message was saved. Email delivery is unconfirmed.",
  unknown: "Your message was saved. Email delivery is unconfirmed.",
  skipped: "Your message has been saved.",
};

export default function MessageForm({ listingId, secondary = false }: { listingId: string; secondary?: boolean }) {
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submission = useRef<{ id: string; payload: string } | null>(null);
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const payload = {
        listing_id: listingId,
        buyer_email: data.get("buyer_email"),
        message: data.get("message"),
      };
      const key = JSON.stringify(payload);
      if (submission.current?.payload !== key) {
        submission.current = { id: crypto.randomUUID(), payload: key };
      }
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, submission_id: submission.current.id }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error || "Unable to save your message.");
      const delivery: EmailDelivery | undefined = result.email_delivery;
      setConfirmation(delivery ? confirmations[delivery] : "Your message has been saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Try sending again.");
    } finally {
      setBusy(false);
    }
  }
  if (confirmation)
    return (
      <p className="sell-success" role="status">
        <CheckCircle size={18} /> {confirmation}
      </p>
    );
  if (!open)
    return (
      <Button type="button" variant={secondary ? "outline" : "default"} onClick={() => setOpen(true)}>
        <MessageCircle size={18} /> Message Seller
      </Button>
    );
  return (
    <form onSubmit={send} className="sell-form sell-message">
      <h2>Message seller</h2>
      <label>
        Your email
        <input
          required
          autoFocus
          type="email"
          autoComplete="email"
          maxLength={255}
          name="buyer_email"
        />
      </label>
      <label>
        Message
        <textarea
          required
          maxLength={4000}
          name="message"
          rows={3}
          defaultValue="Hi, is this still available?"
        />
      </label>
      {error && (
        <p role="alert" className="sell-error">
          {error}
        </p>
      )}
      <Button type="submit" disabled={busy}>
        {busy && <LoaderCircle size={16} className="sell-spin" />}
        {busy ? "Saving…" : "Send message"}
      </Button>
    </form>
  );
}
