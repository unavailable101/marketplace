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

## Storage

Supabase stores listings and private buyer messages in the database and listing photos in Storage. Bookmarks are local to each browser.

## Check the guest flow

1. Choose **Create listing**, select **Item for sale**, and publish a photo with the required details.
2. Return to Marketplace, select the item's category, or search for its title.
3. Open the item and check its photo, description, price, and seller email.
4. Choose **Message Seller**, enter a buyer email and message, and send. On a test Supabase project, verify that the inquiry appears in **Table Editor → messages**.
