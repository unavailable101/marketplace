"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ImagePlus,
  ImageIcon,
  LoaderCircle,
  MapPin,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { categories, slugify } from "@/lib/categories";
import { checkoutAmount, platformFeeCents, platformFeePercent } from "@/lib/marketplace-pricing";
import "../selling.css";

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function ListingForm({ sellerEmail, paymentsEnabled }: {
  sellerEmail: string;
  paymentsEnabled: boolean;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reviewed, setReviewed] = useState<FormData | null>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const reviewButton = useRef<HTMLButtonElement>(null);
  const publishLocked = useRef(false);
  const [fields, setFields] = useState({
    title: "",
    price: "",
    category: "",
    location: "",
    description: "",
    seller_email: sellerEmail,
  });
  const change = (name: keyof typeof fields, value: string) =>
    setFields((previous) => ({ ...previous, [name]: value }));

  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  useEffect(() => {
    if (reviewed) reviewHeading.current?.focus();
  }, [reviewed]);

  function choose(file?: File) {
    if (!file) return;
    if (
      !["image/jpeg", "image/webp", "image/png"].includes(file.type) ||
      !file.size ||
      file.size > 5 * 1024 * 1024
    ) {
      setError("Choose a JPG, PNG or WebP photo up to 5 MB.");
      return;
    }
    setPhoto(file);
    setError("");
  }
  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!photo) {
      setError("Add a photo before publishing.");
      picker.current?.focus();
      return;
    }
    const data = new FormData(event.currentTarget);
    for (const field of ["title", "description", "seller_email"] as const) {
      const value = String(data.get(field) ?? "").trim();
      if (!value) {
        setError("Enter a title, description, and seller email before reviewing.");
        (event.currentTarget.elements.namedItem(field) as HTMLElement | null)?.focus();
        return;
      }
    }
    setError("");
    setFields({
      title: String(data.get("title") ?? "").trim(),
      price: String(data.get("price") ?? ""),
      category: String(data.get("category") ?? ""),
      location: String(data.get("location") ?? "").trim(),
      description: String(data.get("description") ?? "").trim(),
      seller_email: String(data.get("seller_email") ?? "").trim(),
    });
    data.set("photo", photo);
    data.set("category", slugify(String(data.get("category") ?? "")));
    setReviewed(data);
  }

  async function publish() {
    if (!reviewed || publishLocked.current) return;
    publishLocked.current = true;
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/listings", {
        method: "POST",
        body: reviewed,
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || typeof result?.id !== "string") {
        const fallback = response.status === 413
          ? "The photo upload is too large. Choose smaller photos and try again."
          : "Unable to publish this listing. Try again.";
        throw new Error(result?.error || fallback);
      }
      // Start a fresh navigation after publishing so browse data is fetched again.
      window.location.assign("/item/" + result.id + "?published=1");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Try publishing again.",
      );
      publishLocked.current = false;
      setBusy(false);
    }
  }
  const price = Number(reviewed?.get("price") ?? fields.price);
  const amount = checkoutAmount(price);
  const fee = amount === null ? null : platformFeeCents(amount);
  const canShowBuyNow = paymentsEnabled && fields.seller_email.trim().toLowerCase() === sellerEmail.toLowerCase();

  return (
    <main className="sell-shell">
      <Link href="/create" className="sell-back">
        <ArrowLeft size={16} /> Listing types
      </Link>
      <h1 ref={reviewHeading} tabIndex={reviewed ? -1 : undefined}>
        {reviewed ? "Review your listing" : "Create a listing"}
      </h1>
      <div className="sell-columns">
        <form onSubmit={review} hidden={Boolean(reviewed)} className={reviewed ? "hidden" : "sell-panel sell-form"}>
          <h2>Item for sale</h2>
          <label
            className={"sell-drop" + (dragging ? " dragging" : "")}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              choose(e.dataTransfer.files[0]);
            }}
          >
            <input
              ref={picker}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => choose(e.target.files?.[0])}
            />
            <ImagePlus size={28} />
            <strong>{photo ? "Change photo" : "Add a photo"}</strong>
            <small>Drop a JPG, PNG or WebP here · 5 MB max</small>
          </label>
          <label>
            Title
            <input
              required
              maxLength={255}
              name="title"
              value={fields.title}
              onChange={(e) => change("title", e.target.value)}
            />
          </label>
          <label>
            Price ($)
            <input
              required
              type="number"
              inputMode="decimal"
              min="0"
              max="99999999.99"
              step="0.01"
              name="price"
              value={fields.price}
              onChange={(e) => change("price", e.target.value)}
            />
          </label>
          <label>
            Category
            <select
              required
              name="category"
              value={fields.category}
              onChange={(e) => change("category", e.target.value)}
            >
              <option value="">Select a category</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Description
            <textarea
              required
              rows={3}
              name="description"
              maxLength={5000}
              value={fields.description}
              onChange={(e) => change("description", e.target.value)}
            />
          </label>
          <label>
            Seller email
            <input
              required
              type="email"
              name="seller_email"
              autoComplete="email"
              aria-describedby="seller-email-hint"
              maxLength={255}
              value={fields.seller_email}
              onChange={(e) => change("seller_email", e.target.value)}
            />
            <small id="seller-email-hint">
              {sellerEmail && fields.seller_email === sellerEmail
                ? "Filled from Connect with Stripe. You can change this address."
                : "For Buy Now, use the email you entered on Connect with Stripe."}
            </small>
          </label>
          <label>
            Location <small>(optional)</small>
            <input
              name="location"
              placeholder="Palo Alto, CA"
              maxLength={255}
              value={fields.location}
              onChange={(e) => change("location", e.target.value)}
            />
          </label>
          {error && (
            <p className="sell-error" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" ref={reviewButton}>Review listing</Button>
        </form>
        <section
          className={reviewed ? "sell-panel sell-preview sell-review-preview" : "sell-panel sell-preview"}
          aria-label={reviewed ? "Listing details" : "Live listing preview"}
        >
          <h2>{reviewed ? "Listing details" : "Listing preview"}</h2>
          <div className="sell-media">
            {preview ? (
              <img src={preview} alt="Selected listing photo" />
            ) : (
              <ImageIcon size={54} strokeWidth={1.25} />
            )}
          </div>
          <h3>{fields.title || "Item title"}</h3>
          <strong className="sell-price">
            {fields.price ? currency.format(Number(fields.price)) : "$0"}
          </strong>
          {fields.location && <span className="sell-meta"><MapPin size={15} aria-hidden="true" /> {fields.location}</span>}
          {fields.category && <p>{fields.category}</p>}
          {fields.description && (
            <p className="sell-description">{fields.description}</p>
          )}
          {fields.seller_email && <p className="break-all">{fields.seller_email}</p>}
        </section>
        {reviewed && (
          <section className="sell-panel grid gap-4" aria-labelledby="listing-payment">
            <div className="grid gap-2">
              <h2 id="listing-payment">{canShowBuyNow && fee !== null ? "How buyers can pay" : "Publish your listing"}</h2>
              <p className="text-sm text-slate-600">
                {canShowBuyNow && fee !== null
                  ? "This listing email is connected to Stripe. Eligible listings can offer Buy Now while card payments are enabled."
                  : amount === null
                    ? "Buyers can message you about this item. Buy Now requires a price from $0.50 to $999,999.99."
                    : "You can publish now and buyers can message you about this item. Stripe setup is optional."}
              </p>
            </div>
            {canShowBuyNow && amount !== null && fee !== null && (
              <dl className="grid gap-2 border-y border-slate-200 py-4 text-sm">
                <div className="flex justify-between gap-3">
                  <dt>Listing price</dt><dd>{currency.format(amount / 100)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>Marketplace fee ({platformFeePercent}%)</dt><dd>{currency.format(fee / 100)}</dd>
                </div>
                <div className="flex justify-between gap-3 font-semibold">
                  <dt>Remaining after marketplace fee</dt><dd>{currency.format((amount - fee) / 100)}</dd>
                </div>
              </dl>
            )}
            {canShowBuyNow && fee !== null && (
              <p className="text-sm text-slate-600">The marketplace fee applies when you sell through Buy Now. Stripe may deduct a separate card processing fee.</p>
            )}
            {error && <p className="sell-error" role="alert">{error}</p>}
            <div className="flex flex-wrap gap-3">
              <Button type="button" disabled={busy} onClick={publish}>
                {busy && <LoaderCircle className="sell-spin" size={16} aria-hidden="true" />}
                {busy ? "Publishing…" : "Publish listing"}
              </Button>
              <Button type="button" variant="outline" disabled={busy} onClick={() => {
                setError("");
                setReviewed(null);
                requestAnimationFrame(() => reviewButton.current?.focus());
              }}>Edit details</Button>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
