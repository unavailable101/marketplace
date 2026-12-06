# Repository Guidelines

## Project structure

This guest marketplace uses Next.js 15 App Router, React 19, and TypeScript. Put pages in `src/app/` and HTTP handlers in `src/app/api/`. Follow the existing dynamic route patterns, such as `item/[id]/page.tsx` and `category/[slug]/page.tsx`.

Keep shared layout, marketplace features, and shadcn/ui primitives in their respective `src/components/` subdirectories. Use `src/lib/listing-query.ts` for browse filters and sorting, `api-validation.ts` for request validation, and `marketplace-store.ts` for persistence. Fonts and static images live in `public/`. `docs/` is git-ignored and local only; read `docs/test-4-stripe-todo.md` for the current task checklist.

## Development commands

Use Node.js 22 LTS or later and run commands from the repository root.

- `npm ci` installs dependencies from the lockfile.
- `npm run dev` starts the development server at `http://localhost:3000`.
- `npm run typecheck` checks strict TypeScript types.
- `npm run build` creates the production build. Run `npm start` to serve it locally.

## Coding style

Match the existing two-space indentation, double quotes, and semicolons. Use PascalCase component names, camelCase functions, and kebab-case filenames such as `listing-filters.tsx`. Use `@/` for imports rooted in `src/`. Keep server-only code in modules that import `"server-only"` and add `"use client"` to components that need browser state or events. The project has no dedicated lint or formatting script.

## Testing

Run typecheck and a production build before submitting code changes. There is no configured test runner or coverage threshold. Follow the guest flow in `README.md`: publish a listing with a photo, find it through search and filters, open its detail page, and send a buyer message. Use the Supabase project's tables to confirm records appear.

## Current task: Stripe Connect (hiring test 4)

Add Stripe Connect so sellers can be paid and buyers can use **Buy Now**. Follow `docs/test-4-stripe-todo.md` in order. The app stays a **guest marketplace**: no login. A seller is identified by the email on their listing.

### Hard rules

- **Sandbox only.** Keys must start with `sk_test_` / `pk_test_`. If you see `sk_live_` or `pk_live_`, stop and tell the user.
- **Never commit, print, or log secrets** (Stripe keys, `whsec_` webhook secrets, Supabase secret keys). Use `.env.local` and Vercel environment variables only. Never give a secret a `NEXT_PUBLIC_` prefix.
- **Test 3 must keep working.** It shares this Supabase project. Database changes must be additive (new columns with defaults, new tables). Never rename or drop existing columns, tables, policies, or buckets. Do not change the behavior of the `marketplace-write` Edge Function; put Stripe logic in new routes or functions.
- **Price and fee are computed on the server** from the listing row, in cents. Never trust an amount sent by the browser.
- **New tables** (`sellers`, `orders`) get row-level security enabled and no grants for `anon` or `authenticated`. Do not store Stripe account IDs on `listings`.
- **Webhook:** read the raw body with `await request.text()`, verify the signature, ignore events you do not recognize, return 200, and make handling idempotent (`orders.stripe_session_id` is unique).
- **Only the webhook** marks an order paid and a listing sold. The success page reads saved data and never trusts the URL.
- Never run destructive SQL or `supabase db reset` against the shared project. Save every schema change as a file in `supabase/migrations/`.
- Ask before adding any dependency other than the official `stripe` package.

### Stripe conventions

- Create one server-only helper (`src/lib/stripe.ts`, importing `"server-only"`) that builds the Stripe client from `STRIPE_SECRET_KEY`.
- Use a direct charge: create the Checkout Session with the seller's connected account (`{ stripeAccount }`) and `payment_intent_data.application_fee_amount` (10%).
- Route handlers that use the Stripe SDK set `export const runtime = "nodejs"`.
- Events for connected accounts include `event.account`. Match them to your own sellers and orders before acting.
- Test card: `4242 4242 4242 4242`, any future expiry, any CVC and ZIP.

## Commits and pull requests

The user handles all Git operations. Leave changes unstaged and uncommitted. Do not run Git commands unless the user explicitly requests a specific Git operation.

Use conventional commits: `feat`, `fix`, `refactor`, `docs`, `style`, `chore`, `test`, with an optional scope. Use `docs:` (not `doc:`) for documentation. Keep commits small and focused, for example `feat: add seller onboarding with Stripe Connect`. In pull requests, describe the user-visible change, list the checks performed, and include screenshots for layout changes.

Before finishing any task: run `npm run typecheck` and `npm run build`, then check the flow you changed in the browser.
