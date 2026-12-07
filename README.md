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

## Test Buy Now

Before testing purchases, apply the purchase reservations migration through Supabase SQL Editor. Verify seller onboarding and configure the Stripe webhook. On an available listing from that seller, choose **Buy Now** and pay on Stripe Checkout with test card `4242 4242 4242 4242`. Use a future expiry and any CVC.

The confirmation page shows payment status from Supabase. After the webhook processes the payment, confirm that the order appears in `orders` and that the listing shows **Sold**. If you abandon Checkout, its reservation is released when you return to the marketplace through Stripe’s back link or when the session expires.

### Verify the seller payment and marketplace fee

In your own Stripe sandbox, open the payment on the connected seller account.
Compare the amount and application fee with the matching Supabase `public.orders`
row. Use the seller’s Stripe balance transaction to see processing charges and the
actual change to their balance. A payout to a bank is a separate Stripe record.

For a dashboard report of confirmed payments, run
`supabase/migrations/20261207210000_marketplace_payment_transactions.sql` in the
Supabase Dashboard SQL Editor. Then query the read-only report there:

```sql
select *
from marketplace_payments.transactions
order by confirmed_at desc;
```

The report shows the seller’s amount before Stripe processing fees. It uses the
existing orders, so applying it does not require copying or deleting any records.

## Storage

Supabase stores listings and private buyer messages in the database and listing photos in Storage. Bookmarks are local to each browser.

## Check the guest flow

1. Choose **Create listing**, select **Item for sale**, and publish a photo with the required details.
2. Return to Marketplace, select the item's category, or search for its title.
3. Open the item and check its photo, description, price, and seller email.
4. Choose **Message Seller**, enter a buyer email and message, and send. On a test Supabase project, verify that the inquiry appears in **Table Editor → messages**.
