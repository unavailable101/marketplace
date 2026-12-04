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
import "../selling.css";

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export default function CreateItemPage() {
  const picker = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [fields, setFields] = useState({
    title: "",
    price: "",
    category: "",
    location: "",
    description: "",
    seller_email: "",
  });
  const change = (name: keyof typeof fields, value: string) =>
    setFields((previous) => ({ ...previous, [name]: value }));

  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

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
  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!photo) {
      setError("Add a photo before publishing.");
      picker.current?.focus();
      return;
    }
    setError("");
    setBusy(true);
    const data = new FormData(event.currentTarget);
    data.set("photo", photo);
    data.set("category", slugify(fields.category));
    try {
      const response = await fetch("/api/listings", {
        method: "POST",
        body: data,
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
      setBusy(false);
    }
  }
  return (
    <main className="sell-shell">
      <Link href="/create" className="sell-back">
        <ArrowLeft size={16} /> Listing types
      </Link>
      <h1>Create a listing</h1>
      <div className="sell-columns">
        <form onSubmit={publish} className="sell-panel sell-form">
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
              maxLength={255}
              value={fields.seller_email}
              onChange={(e) => change("seller_email", e.target.value)}
            />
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
          <Button type="submit" disabled={busy}>
            {busy && <LoaderCircle className="sell-spin" size={16} />}{" "}
            {busy ? "Publishing…" : "Publish listing"}
          </Button>
        </form>
        <section
          className="sell-panel sell-preview"
          aria-label="Live listing preview"
        >
          <h2>Listing preview</h2>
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
          <span className="sell-meta">
            <MapPin size={15} /> {fields.location || "Palo Alto, CA"}
          </span>
          {fields.category && <p>{fields.category}</p>}
          {fields.description && (
            <p className="sell-description">{fields.description}</p>
          )}
          {fields.seller_email && <p>{fields.seller_email}</p>}
        </section>
      </div>
    </main>
  );
}
