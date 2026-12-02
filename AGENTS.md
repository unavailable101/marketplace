# Repository Guidelines

## Project structure

This guest marketplace uses Next.js 15 App Router, React 19, and TypeScript. Put pages in `src/app/` and HTTP handlers in `src/app/api/`. Follow the existing dynamic route patterns, such as `item/[id]/page.tsx` and `category/[slug]/page.tsx`.

Keep shared layout, marketplace features, and shadcn/ui primitives in their respective `src/components/` subdirectories. Use `src/lib/listing-query.ts` for browse filters and sorting, `api-validation.ts` for request validation, and `marketplace-store.ts` for persistence. Product photos and fonts live in `public/`. Consult `docs/` for wireframes and the planned Supabase integration.

## Development commands

Use Node.js 22 LTS or later and run commands from the repository root.

- `npm ci` installs dependencies from the lockfile.
- `npm run dev` starts the development server at `http://localhost:3000`.
- `npm run typecheck` checks strict TypeScript types.
- `npm run build` creates the production build. Run `npm start` to serve it locally.

## Coding style

Match the existing two-space indentation, double quotes, and semicolons. Use PascalCase component names, camelCase functions, and kebab-case filenames such as `listing-filters.tsx`. Use `@/` for imports rooted in `src/`. Keep filesystem access in server modules and add `"use client"` to components that need browser state or events. The project has no dedicated lint or formatting script.

## Testing

Run typecheck and a production build before submitting code changes. There is no configured test runner or coverage threshold. Follow the guest flow in `README.md`: publish a listing with a photo, find it through search and filters, open its detail page, and send a buyer message. Use a temporary `MARKETPLACE_DATA_DIR` to isolate test submissions. Confirm the message record appears under its `messages/` directory. Keep local data and environment secrets out of commits.

## Commits and pull requests

Recent commits use short subjects such as `feat: add filters and skeleton loading to the listing grids` and the `doc:` prefix for documentation. In pull requests, describe the user-visible change and list the checks performed. Link a related issue when applicable and include desktop or mobile screenshots for layout changes.
