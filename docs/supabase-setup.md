# Supabase setup for the guest marketplace

The marketplace defaults to local filesystem storage. Supabase mode uses the project's publishable key to read listing data and invoke a guest write function. The function validates submissions and uses credentials injected by Supabase to write listings, photos, and private buyer messages. Email delivery is a future step.

## 1. Create a development project

1. In the Supabase dashboard, create a project in your organization, choose a region near your Next.js host, and save the database password in your password manager.
2. Open **Connect** and copy the project URL and publishable key into `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Those are the only Supabase credentials the Next.js app needs. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)
3. Enable the Data API for the project and include `public` in its exposed schemas. The migration controls which roles can access the marketplace tables. [Securing the Data API](https://supabase.com/docs/guides/api/securing-your-api)

## 2. Create the tables

Apply the [guest marketplace migration](../supabase/migrations/20261202151212_marketplace_guest_backend.sql) and the [listing reads migration](../supabase/migrations/20261202153612_marketplace_public_listing_reads.sql) in order. If you already created `listings` and `messages`, review their definitions and policies first. The first migration prepares the tables and revokes direct client access. The second grants read access to the public listing columns, including the seller address already displayed on item pages. Both preserve existing rows. A Supabase CLI push records the migrations in project history. [Database migrations](https://supabase.com/docs/guides/deployment/database-migrations)

Guest database writes go through the `marketplace-write` Edge Function. The `messages` table stays private and guest roles have no direct write access to either marketplace table. Both listing timestamps are set at creation. [Data API security](https://supabase.com/docs/guides/api/securing-your-api)

## 3. Create photo storage

The migration creates a public `listing-images` bucket with a **5 MiB (5,242,880 bytes)** limit and `image/jpeg`, `image/png`, and `image/webp` allowed. For an existing bucket, verify these settings in **Storage** because the migration preserves its configuration. The bucket-specific policy keeps Storage API uploads, replacements, and deletions on the server. Anyone with a public photo URL can view it. [Creating buckets](https://supabase.com/docs/guides/storage/buckets/creating-buckets) · [Public bucket access](https://supabase.com/docs/guides/storage/buckets/fundamentals)

## 4. Deploy the guest write function

From the repository root, deploy [marketplace-write](../supabase/functions/marketplace-write/index.ts) using Supabase CLI v3 with access to the development project. [Deploy Edge Functions](https://supabase.com/docs/guides/functions/deploy)

```sh
supabase functions deploy marketplace-write --remote=<project-ref> --use-api
```

The function accepts project publishable keys and validates both multipart listing submissions and JSON message submissions. Supabase injects the admin credential into the function runtime. The [function configuration](../supabase/config.toml) allows guest calls without a user session, while the function's auth wrapper checks the project key. [Edge Function auth](https://supabase.com/docs/guides/functions/auth) · [Default function credentials](https://supabase.com/docs/guides/functions/secrets)

With the two `NEXT_PUBLIC_` variables set, run `MARKETPLACE_BACKEND=supabase npm run dev` for one session. Leave `MARKETPLACE_BACKEND` unset for local mode, or set it in your hosting environment to enable Supabase there. Each backend has its own records and photos.

The [Supabase store](../src/lib/supabase-marketplace-store.ts) uses the existing [Supabase server helper](../utils/supabase/server.ts) for listing queries and function calls. Guest browsing and writes require no Supabase Auth session.

| Existing operation | Supabase implementation |
| --- | --- |
| `browseListings(filters, category)` | Read the catalog in batches using the listing ID and reuse the local filters and sort. Pickup locations come from the full catalog so filters remain selectable even with zero matches. The home page, category pages, and listings API share this logic. |
| `getListing(id)` | Validate the UUID, query the primary key with `.maybeSingle()`, and return the listing or `null`. Propagate database failures separately so a service outage does not appear as a missing item. |
| `createListing(input, photo)` | The function verifies fields and the photo signature, uploads the photo under a new listing UUID, and saves the listing with its public photo URL. Return the saved row with HTTP 201. |
| `getPhoto(name)` | New items render their stored public URL directly. For existing `/api/photos/<uuid>.<ext>` links, retain the route and serve or redirect validated names to their migrated objects. |
| `saveMessage(listing, buyer_email, message)` | The function looks up the recipient by listing ID and saves the inquiry. Return only `{ id }` with HTTP 201. |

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
| Use **Message Seller** from a guest browser. | The form confirms the message was saved. **Table Editor → messages** shows the correct listing ID, buyer email, seller email, and text. |
| Check message privacy with a publishable key. | A direct Data API request with that key cannot retrieve message rows. The browser’s network requests and client bundle contain no secret key. |

If verification fails before accepting live writes, switch the selector back to `local` and restart. If Supabase has already accepted new submissions, pause writes and reconcile those listings, photos, and messages before reverting.
