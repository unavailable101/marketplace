# Supabase setup for the guest marketplace

The app currently stores published listings, photos, and buyer messages on the Next.js server. The proposed integration moves records to Supabase Postgres and photos to Supabase Storage. Visitors will still browse, publish, and message sellers as guests. The existing Next.js server will validate submissions and hold the Supabase credential. For **Message Seller**, Supabase will store each inquiry and Gmail will email it to the address on the listing. Sellers can reply to the buyer from their inbox. This guide describes the planned integration.

## 1. Create a development project

1. In the Supabase dashboard, create a project in your organization, choose a region near your Next.js host, and save the database password in your password manager.
2. Open **Connect** and copy the project URL. In **Settings → API Keys**, create or copy a secret key for the marketplace server. The SDK uses the project URL and secret key. The database password is for database administration. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)
3. Enable the Data API for the project and include `public` in its exposed schemas. The grants below control which roles can access the two tables. [Securing the Data API](https://supabase.com/docs/guides/api/securing-your-api)

## 2. Create the tables

For a **fresh project**, run the following once in the dashboard SQL Editor. When implementing the integration, keep this SQL in a versioned migration so other environments can reproduce it. If you already ran the original reference schema, review the existing tables, grants, and policies before applying changes.

```sql
begin;

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  title varchar(255) not null check (length(trim(title)) > 0),
  description text not null check (length(description) between 1 and 10000),
  price numeric(10,2) not null check (price >= 0),
  category varchar(100) not null,
  seller_email varchar(255) not null,
  image_url text not null,
  location varchar(255) not null default 'Palo Alto, CA',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  buyer_email varchar(255) not null,
  seller_email varchar(255) not null,
  message text not null check (length(message) between 1 and 5000),
  created_at timestamptz not null default now()
);

create index listings_recent_idx on public.listings (created_at desc, id);
create index listings_category_recent_idx on public.listings (category, created_at desc, id);
create index messages_listing_idx on public.messages (listing_id);

alter table public.listings enable row level security;
alter table public.messages enable row level security;
revoke all on public.listings, public.messages from public, anon, authenticated;
grant select, insert on public.listings, public.messages to service_role;

commit;
```

Guests read listings and send messages through Next.js. The server secret uses the privileged service role and bypasses row-level security, so the route handlers must enforce the allowed operations. Buyer messages stay private. Omit the reference schema’s public message-read and direct-insert policies. Also omit the email-based owner-update policy: a typed seller email does not establish ownership. Both timestamps are set at creation because the app currently supports creation only. [Supabase API keys and roles](https://supabase.com/docs/guides/getting-started/api-keys)

## 3. Create photo storage

In **Storage → New bucket**, name the bucket `listing-images` and make it public so item photos can load by URL. Set its file size limit to **5 MiB (5,242,880 bytes)** and allowed MIME types to `image/jpeg`, `image/png`, and `image/webp`. These match the existing upload validator. All uploads go through the server, so leave guest upload, replacement, and deletion policies unset. Anyone with a public photo URL can view it. [Creating buckets](https://supabase.com/docs/guides/storage/buckets/creating-buckets) · [Public bucket access](https://supabase.com/docs/guides/storage/buckets/fundamentals)

## 4. Wire Supabase into Next.js

These are **future implementation steps**. Setting the variables alone will not activate Supabase in the current app.

1. Run `npm install --save-exact @supabase/supabase-js server-only` from the repository root and commit the resulting lockfile.
2. Set the proposed variables below in the root `.env.local` for development and in the hosting platform’s server environment for deployment. Restart the development server or redeploy after changing them. Keep the secret out of Git, logs, and variables prefixed with `NEXT_PUBLIC_`. [Supabase key handling](https://supabase.com/docs/guides/getting-started/api-keys)

   ```dotenv
   MARKETPLACE_BACKEND=supabase
   SUPABASE_URL=https://<project-ref>.supabase.co
   SUPABASE_SECRET_KEY=<server-secret-key>
   ```

3. Add a server client module that imports `server-only` and initializes `createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } })` with the environment values. Guest requests need no session, Auth middleware, or sign-in screen.
4. Keep [marketplace-store.ts](../src/lib/marketplace-store.ts) as the shared entry point. Move its filesystem implementation into a local adapter and implement the same operations in a Supabase adapter. Default the proposed selector to `local`. Selecting `supabase` with missing credentials should fail clearly so writes never silently land in a different store.

| Existing operation | Supabase implementation |
| --- | --- |
| `browseListings(filters, category)` | Return `{ items, locations }`. Apply category, case-insensitive exact pickup location, keyword, and inclusive numeric price bounds before paging. Use the allowlisted sort (newest, title A–Z, price ascending or descending), then newest timestamp and ID to break ties. Fetch distinct locations across the entire catalog so filters remain selectable even with zero matches. The home page, category pages, and listings API share this store operation. Keep the GET response as an array. |
| `getListing(id)` | Validate the UUID, query the primary key with `.maybeSingle()`, and return the listing or `null`. Propagate database failures separately so a service outage does not appear as a missing item. |
| `createListing(input, photo)` | Keep the existing multipart validation for fields, category slug, size, and image signature. Generate a listing UUID, upload its photo as `<uuid>.<verified-extension>` with the matching MIME type and `upsert: false`, then insert the listing with that UUID and the public asset URL in `image_url`. Return the saved row with HTTP 201. |
| `getPhoto(name)` | New items render their stored public URL directly. For existing `/api/photos/<uuid>.<ext>` links, retain the route and serve or redirect validated names to their migrated objects. |
| `saveMessage(listing, buyer_email, message)` | The existing POST handler looks up the listing first. Insert the buyer email and message with the listing ID and seller email from that lookup. Return only `{ id }` with HTTP 201. Save the row with email delivery pending. The Next.js server will attempt email delivery as described below. |

Storage upload and row insertion are separate operations. On a confirmed insert failure, remove the newly uploaded object. If the insert response times out, look up the generated UUID before cleanup. A committed row must keep its photo. If the outcome still cannot be determined, retain the object for reconciliation.

## 5. Configure real seller emails

For this small test, use **Supabase Free + a free Gmail sender account**. You can run Next.js locally to test real delivery without paying for hosting or buying a domain. The sender account is configured once by the app owner. Buyers and sellers use the marketplace as guests. [Supabase pricing](https://supabase.com/pricing) · [Gmail sending limits](https://support.google.com/mail/answer/22839)

### Set up the sender

1. Choose a Gmail mailbox for the marketplace and turn on 2-Step Verification. If the account supports **App passwords**, generate one for this test. Store it in the server environment. [Google App Passwords](https://support.google.com/accounts/answer/185833)
2. In the Next.js project's local environment, set the proposed variables below. Use the same server-only variables on the host if deploying. Gmail handles sending. Supabase Auth SMTP settings apply to account-related emails and can be left alone for this guest flow. [Supabase Auth SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

   ```dotenv
   GMAIL_SENDER=your-test-mailbox@gmail.com
   GMAIL_APP_PASSWORD=<app-password-generated-by-google>
   ```

3. If App passwords are unavailable or the host blocks outbound SMTP, use **Google Cloud Console → Gmail API** on the no-cost Standard Tier. Configure an OAuth client with the server's registered callback URL, add the sender as a test user for an external app in Testing, and authorize that mailbox with the `gmail.send` scope and offline access. Keep the OAuth credentials and refresh token on the server. Use `users.messages.send` over HTTPS. A testing-mode refresh token for this scope can expire after seven days, requiring the app owner to authorize again. [Gmail API quotas](https://developers.google.com/workspace/gmail/api/guides/quotas) · [Google OAuth for server applications](https://developers.google.com/identity/protocols/oauth2/web-server) · [Token expiration](https://developers.google.com/identity/protocols/oauth2#expiration)

### Planned changes to the codebase

- **Store.** Add a migration for delivery state on each message. Mark imported inquiries as `skipped` and explicitly set new submissions to `pending`. Permit the server role to update delivery fields. Preserve the inquiry even when Gmail is unavailable.
- **Sender.** Add a server-only helper at `src/lib/seller-email.ts`. For the SMTP path use Nodemailer with `smtp.gmail.com`, port 465, TLS, and the app password. Send plain text from the configured Gmail address to the listing's stored seller email. Set Reply-To to the validated buyer address. Include the item title and inquiry. [Nodemailer Gmail guide](https://nodemailer.com/usage/using-gmail/)
- **Guest API.** In `src/app/api/messages/route.ts`, validate the buyer email as a single mailbox, look up the seller, rate-limit guest submissions, and save the message before attempting delivery. Use one submission UUID per inquiry to deduplicate repeat requests. Claim a pending row atomically before sending, then record the outcome. Mark confirmed acceptance as `accepted`; mark definite rejection as `failed`. If the connection drops after submission or the process stops during a send, flag it for review before retrying because SMTP may already have accepted it.
- **Buyer confirmation.** The form in `src/app/item/[id]/message-form.tsx` should reuse the submission UUID when retrying and confirm that the message was saved. For the test, the operator can review failed sends and retry confirmed failures after fixing the cause.

### Verify a real email

Publish a listing using a seller inbox you control. From a guest browser, submit an inquiry using a different buyer email. Confirm one row in Supabase, open the actual email in the seller inbox (check spam too), and click **Reply** to verify the draft addresses the buyer. Then simulate an invalid sender credential and verify the message is still saved and the delivery failure is recorded.

## 6. Move existing data and verify the switch

For an empty development marketplace, start with empty tables and publish a test item. To keep existing data, briefly pause submissions and back up `MARKETPLACE_DATA_DIR` (default `.marketplace-data/`). Import listings before messages. Upload each listing’s photo, replace its local image URL, and preserve UUIDs and timestamps so bookmarks, detail links, and message relationships continue to work. Include rows from [seed.ts](../src/lib/seed.ts) if messages reference sample listings. Their bundled images can keep their existing `/images/…` URLs. Compare imported row counts and open sample photos before enabling writes on the new backend.

| Guest acceptance check | Evidence to look for |
| --- | --- |
| Publish a listing with a photo and all required fields. | One row in **Table Editor → listings** and one readable photo in **Storage → listing-images**. An invalid photo should create neither. |
| Open the home page from another browser and choose the item’s category. | The new listing appears under **All items** and its category. Searching its title finds it. |
| Open the item URL directly and refresh. | The correct photo, price, description, location, and seller email load. A nonexistent listing returns 404. |
| Use **Message Seller** from a guest browser. | The form confirms success. **Table Editor → messages** shows the correct listing ID, buyer email, seller email, and text. Confirm the seller receives one email and Reply addresses the buyer. |
| Check message privacy with a publishable key. | A direct Data API request with that key cannot retrieve message rows. The browser’s network requests and client bundle contain no secret key. |

If verification fails before accepting live writes, switch the selector back to `local` and restart. If Supabase has already accepted new submissions, pause writes and reconcile those listings, photos, and messages before reverting.
