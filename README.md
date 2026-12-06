# Marketplace

A guest marketplace built with Next.js 15 App Router, React 19, TypeScript, Tailwind CSS, shadcn/ui, and Lucide.

## Run locally

Use Node.js 22 LTS or later. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. The Supabase project needs the `listings` and `messages` tables, the `listing-images` Storage bucket, and the deployed `marketplace-write` Edge Function.

From the repository root, run:

```sh
npm ci
npm run dev
```

Open http://localhost:3000. For a production Node server, run `npm run build` followed by `npm start`.

## Stripe seller setup

Apply the Stripe migration to the same Supabase project. For local onboarding, add `STRIPE_SECRET_KEY` from your Stripe sandbox and `SUPABASE_SECRET_KEY` from your Supabase project to `.env.local`. Both variables are server-only. The hosted flow uses `http://localhost:3000` locally and Vercel's production URL when deployed. Set `MARKETPLACE_URL` if you use a different origin.

Forward connected-account events from the same Stripe sandbox to `http://localhost:3000/api/stripe/webhook`. Save the local listener's signing secret as `STRIPE_WEBHOOK_SECRET` in `.env.local`, then restart the app. Open `/connect`, enter a listing email, and complete hosted onboarding with test data. A verified `account.updated` event updates `sellers.charges_enabled`.

Seller setup uses the listing email without verifying ownership, as specified for this sandbox guest flow. Use dedicated demo emails for each Stripe sandbox.

## Register the deployed Stripe webhook

Deploy the Test 4 app to a public Vercel production URL. Run this once from the repository root, with the sandbox key for that deployment in `.env.local`.

```sh
node --env-file=.env.local scripts/create-webhook.mjs https://YOUR-APP.vercel.app
```

The script registers `/api/stripe/webhook` for connected accounts and saves the signing secret in `.env.local`. Copy the value of `STRIPE_WEBHOOK_SECRET` into the Test 4 project's Vercel Production environment variables and redeploy. The deployed app uses the secret to verify notifications from Stripe.

## Storage

Supabase stores listings and private buyer messages in the database and listing photos in Storage. Bookmarks are local to each browser.

## Check the guest flow

1. Choose **Create listing**, select **Item for sale**, and publish a photo with the required details.
2. Return to Marketplace, select the item's category, or search for its title.
3. Open the item and check its photo, description, price, and seller email.
4. Choose **Message Seller**, enter a buyer email and message, and send. On a test Supabase project, verify that the inquiry appears in **Table Editor → messages**.
