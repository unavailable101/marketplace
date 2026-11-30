# Marketplace

A guest marketplace built with Next.js 15 App Router, React 19, TypeScript, Tailwind CSS, shadcn/ui, and Lucide. The screens follow the wireframes in `docs/`.

## Run locally

With Node.js 22 LTS or later installed, run:

```sh
npm install
npm run dev
```

Open http://localhost:3000. For a production Node server, run `npm run build` followed by `npm start`.

## Temporary storage

The marketplace starts with nine sample listings. Newly published listings, uploaded photos, and buyer messages are stored by the server in `.marketplace-data/`. Set `MARKETPLACE_DATA_DIR` to a writable persistent volume when running on a host. All visitors to that server share the listings. Bookmarks are local to each browser.

The data access functions in `src/lib/marketplace-store.ts` isolate persistence from pages and API handlers. Listing and message records follow the supplied Supabase field names. A future Supabase integration can replace these functions. The current version requires no accounts, external credentials, or email service.

## Check the guest flow

1. Choose **Create listing**, select **Item for sale**, and publish a photo with the required details.
2. Return to Marketplace, select the item's category, or search for its title.
3. Open the item and check its photo, description, price, and seller email.
4. Choose **Message Seller**, enter a buyer email and message, and send. A successful submission writes a private message record in the store's `messages/` directory.
