# Supabase setup for the guest marketplace

The marketplace defaults to local filesystem storage. Supabase mode uses the project's publishable key to read listing data and invoke a guest write function. The function validates submissions and uses credentials injected by Supabase to write listings, photos, and private buyer messages. Email delivery is a future step.

## 1. Connect your Supabase project

1. Open **Connect** for your project and copy its URL and publishable key into `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Those are the only Supabase credentials the Next.js app needs. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)
2. Enable the Data API and include `public` in its exposed schemas. The integration uses the project's existing `listings` and `messages` tables and the `listing-images` bucket. [Securing the Data API](https://supabase.com/docs/guides/api/securing-your-api)

## 2. Check table permissions

Enable row-level security on both tables. Allow `anon` and `authenticated` to read public listing columns. Before enabling guest writes, remove direct write access to `listings` and direct access to `messages` from `PUBLIC`, `anon`, and `authenticated`. The `marketplace-write` Edge Function uses the service role to read listings and insert listings and messages. [Data API security](https://supabase.com/docs/guides/api/securing-your-api)

## 3. Check photo storage

In **Storage**, verify that `listing-images` is public with a **5 MiB (5,242,880 bytes)** limit and `image/jpeg`, `image/png`, and `image/webp` allowed. Allow photo uploads, replacements, and deletions through the Edge Function's service role. Anyone with a public photo URL can view it. [Creating buckets](https://supabase.com/docs/guides/storage/buckets/creating-buckets) · [Public bucket access](https://supabase.com/docs/guides/storage/buckets/fundamentals)

## 4. Deploy the guest write function

### Supabase Dashboard

1. Open your project's **Edge Functions** page. Choose **Deploy a new function → Via Editor** and name it `marketplace-write`. To update an existing deployment, open the `marketplace-write` function editor. [Dashboard deployment](https://supabase.com/docs/guides/functions/quickstart-dashboard)
2. Replace the editor's `index.ts` with the full contents of [marketplace-write.ts](marketplace-write.ts) and deploy. This reference includes the validator from `supabase/functions/_shared/` so the Dashboard can deploy it as a single file.
3. Open the deployed function's **Details** tab, turn off **Verify JWT with legacy secret**, and save. The function checks the project's publishable key so guests can submit without an Auth session. [Supabase JWT troubleshooting](https://supabase.com/kb/troubleshooting/edge-function-401-error-response)

For future edits, update the [function source](../supabase/functions/marketplace-write/index.ts) and its [shared validator](../supabase/functions/_shared/marketplace-input.ts) as needed. Refresh the single-file reference from those sources before deploying through the Dashboard.

### Supabase CLI

With an authenticated Supabase CLI v3 session, run from the repository root. [Deploy Edge Functions](https://supabase.com/docs/guides/functions/deploy)

```sh
supabase functions deploy marketplace-write --remote=<project-ref> --use-api
```

The CLI bundles the shared validator and reads the JWT setting from [supabase/config.toml](../supabase/config.toml). Supabase injects the credential the function uses for database and Storage writes. [Edge Function auth](https://supabase.com/docs/guides/functions/auth) · [Default function credentials](https://supabase.com/docs/guides/functions/secrets)

### Run the app in Supabase mode

With the two `NEXT_PUBLIC_` variables set, run `MARKETPLACE_BACKEND=supabase npm run dev` for one session. Leave `MARKETPLACE_BACKEND` unset for local mode, or set it in your hosting environment to enable Supabase there. Each backend has its own records and photos.

The [Supabase store](../src/lib/supabase-marketplace-store.ts) uses the existing [Supabase server helper](../utils/supabase/server.ts) for listing queries and function calls. Guest browsing and writes require no Supabase Auth session.

If **Publish** reports “temporarily unavailable” and the server logs show `marketplace-write failed (404)`, confirm that `marketplace-write` is **Active** under **Edge Functions** in the project configured in `NEXT_PUBLIC_SUPABASE_URL`.

| Existing operation | Supabase implementation |
| --- | --- |
| `browseListings(filters, category)` | Read the catalog in batches using the listing ID and reuse the local filters and sort. Pickup locations come from the full catalog so filters remain selectable even with zero matches. The home page, category pages, and listings API share this logic. |
| `getListing(id)` | Validate the UUID, query the primary key with `.maybeSingle()`, and return the listing or `null`. Propagate database failures separately so a service outage does not appear as a missing item. |
| `createListing(request)` | The function verifies fields and the photo signature, uploads the photo under a new listing UUID, and saves the listing with its public photo URL. Return the saved row with HTTP 201. |
| `getPhoto(name)` | Supabase items render their stored public URL. The photo API can also serve a validated filename from the active backend. |
| `saveMessage(request)` | The function looks up the recipient by listing ID and saves the inquiry. Return only `{ id }` with HTTP 201. |

Storage upload and row insertion are separate operations. On a confirmed insert failure, remove the newly uploaded object. If the insert response times out, look up the generated UUID before cleanup. A committed row must keep its photo. If the outcome still cannot be determined, retain the object for reconciliation.

## 5. Planned seller email delivery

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

- **Store.** Add delivery state to each message and explicitly set new submissions to `pending`. Permit the server role to update delivery fields. Preserve the inquiry even when Gmail is unavailable.
- **Sender.** Add a server-only helper at `src/lib/seller-email.ts`. For the SMTP path use Nodemailer with `smtp.gmail.com`, port 465, TLS, and the app password. Send plain text from the configured Gmail address to the listing's stored seller email. Set Reply-To to the validated buyer address. Include the item title and inquiry. [Nodemailer Gmail guide](https://nodemailer.com/usage/using-gmail/)
- **Guest API.** In `src/app/api/messages/route.ts`, validate the buyer email as a single mailbox, look up the seller, rate-limit guest submissions, and save the message before attempting delivery. Use one submission UUID per inquiry to deduplicate repeat requests. Claim a pending row atomically before sending, then record the outcome. Mark confirmed acceptance as `accepted`; mark definite rejection as `failed`. If the connection drops after submission or the process stops during a send, flag it for review before retrying because SMTP may already have accepted it.
- **Buyer confirmation.** The form in `src/app/item/[id]/message-form.tsx` should reuse the submission UUID when retrying and confirm that the message was saved. For the test, the operator can review failed sends and retry confirmed failures after fixing the cause.

### Verify a real email

Publish a listing using a seller inbox you control. From a guest browser, submit an inquiry using a different buyer email. Confirm one row in Supabase, open the actual email in the seller inbox (check spam too), and click **Reply** to verify the draft addresses the buyer. Then simulate an invalid sender credential and verify the message is still saved and the delivery failure is recorded.

## 6. Verify Supabase mode

Publish a test item in Supabase mode. Use `MARKETPLACE_BACKEND=local` to return to your filesystem listings.

| Guest acceptance check | Evidence to look for |
| --- | --- |
| Publish a listing with a photo and all required fields. | One row in **Table Editor → listings** and one readable photo in **Storage → listing-images**. An invalid photo should create neither. |
| Open the home page from another browser and choose the item’s category. | The new listing appears under **All items** and its category. Searching its title finds it. |
| Open the item URL directly and refresh. | The correct photo, price, description, location, and seller email load. A nonexistent listing returns 404. |
| Use **Message Seller** from a guest browser. | The form confirms the message was saved. **Table Editor → messages** shows the correct listing ID, buyer email, seller email, and text. |
| Check message privacy with a publishable key. | A direct Data API request with that key cannot retrieve message rows. The browser’s network requests and client bundle contain no secret key. |
