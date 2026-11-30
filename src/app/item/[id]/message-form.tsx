"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle, LoaderCircle, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function MessageForm({ listingId }: { listingId: string }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listing_id: listingId,
          buyer_email: data.get("buyer_email"),
          message: data.get("message"),
        }),
      });
      if (!response.ok)
        throw new Error(
          (await response.json()).error || "Unable to save your message.",
        );
      setSent(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Try sending again.");
    } finally {
      setBusy(false);
    }
  }
  if (sent)
    return (
      <p className="sell-success" role="status">
        <CheckCircle size={18} /> Your message has been saved.
      </p>
    );
  if (!open)
    return (
      <Button type="button" onClick={() => setOpen(true)}>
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
