<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture
- Keep the initial marketplace in a shared frontend shell with leaf routes for content pages, so navigation and cart state remain consistent.
- Keep marketplace context and its consumer hook in a UI-independent module so hot reloads cannot split provider and consumer context identities.
- Isolate demonstration catalog and pricing calculations in a browser-safe module; production data and authoritative order totals must replace it after backend approval.
- Never turn demonstration checkout or tracking into a real success state without a verified provider or stored order.
- Pre-optimize the marketplace UI dependencies and reject outdated optimization requests so preview reloads cannot mix different React module instances.
- AI-generated product sheets remain in public.products and merge with the live D1 products via useSavedProducts; never move them implicitly.
- Public D1 catalog reads use a fixed-endpoint server function and a shared cached root query, so preview CORS restrictions do not block browsing; demo fixtures are for tests only.
- D1 account sessions use a same-origin HttpOnly cookie; favorites server functions validate the token through /me and never accept a user ID, while D1 scopes every operation to the authenticated owner.
- D1 signup must obtain a verified session before reporting sign-in success; support older Workers by exchanging newly registered credentials through /auth/login without exposing tokens to JavaScript.
- D1 seller products use session-verified server functions and Worker store-owner/member checks; immutable store IDs and persistence readbacks prevent cross-store writes and false success states.
- Store pages load the public D1 products endpoint by store ID, never by store name; private drafts are read only through authenticated seller endpoints.
- Seller store onboarding uses the existing D1 creation endpoint and owner-scoped readbacks; publication remains an administrative status change, and directory visibility is confirmed only by a fresh public catalog read.
- Announcement browsing lives in a focused UI module; resolve relative R2 image paths against the fixed D1 API origin through the shared image helper so stored photos never resolve against the website.
- Announcement detail routes use the published D1 catalog until a public detail endpoint exists; contact links use only explicitly public contact fields and never expose private user profiles.
- Store public announcement contacts separately from account profiles with owner-checked writes; similar offers rank published catalog entries by category then location, excluding the current announcement.
- Announcement contact forms persist to D1 with recipients derived from published announcements, atomic rate limits and session-scoped seller inbox reads; never report delivery before a successful insert or send unconfigured email notifications.
- Personal announcements are managed in "Mes annonces" via owner-scoped Worker routes (my-announcements.ts); drafts are a private flag separate from moderation status, and any owner edit of a non-draft returns it to validation.
- Administration is split between admin.ts (moderation) and admin-console.ts (stats, permanent deletions, reports, audit) Worker handlers, cookie-validating admin.functions.ts server functions, and admin-dashboard.tsx plus admin-console.tsx UI; the Worker remains the authorization authority, deletions clean D1 before unreferenced R2 photos, and global roles live outside the users table.
- Admin-only content (such as the financial forecast) lives in a `.server` module and is returned by a server function after the D1 admin check, so it never ships in the public bundle.
- Store-approval notices derive from the owner-scoped seller stores read and are acknowledged per account on the device; never infer approval from client state or a failed read, so a seller is never told a store is public when it is not.
- TOUT COLIS shipping requests live in D1 behind owner-scoped Worker routes (parcels.ts); customers never send an owner, status or price, quotes come only from admin-checked routes, and public tracking by reference returns status and route only so personal data never leaks.
- A refused store request is stored as the non-public suspended status plus a refusal date and exposed as a distinct status by Worker reads, so the public catalog filter never needs to change; request tracking derives only from the owner-scoped seller stores read.
- TOUT COLIS testimonials live in D1 behind admin-checked Worker routes (parcel-reviews.ts); the public route returns published rows only and the page hides the section when none are returned, so no placeholder or unverified review is ever shown to visitors.
- Promotion alerts are an on-device subscription (no personal data) plus optional browser push; a push is sent only from the seller product save, when a product becomes a live promotion in an active store, deduplicated in a server-only table, and a push failure never fails the save. Never show the push as enabled unless the browser granted permission.

- Keep the entrepreneur invitation on the store directory page in a focused presentation component; directory search and catalog results stay connected to real store data.

- Build the entrepreneur gallery from public catalog stores and products joined strictly by store ID, so similarly named stores never display each other’s products; show an honest empty invitation when no published assortment exists.

- The first-store guide derives progress from owner-scoped store reads and the public catalog, and uses the gallery selector to confirm inclusion; never treat an active status or a private draft as proof of public visibility.
- Store creation drafts are hydrated and saved locally per D1 account, then cleared only after confirmed creation or explicit reset confirmation; failed erasure preserves fields, and drafts never imply submission or public progress.
- Store previews join owner-scoped stores and products by store ID and never change publication; shared previews are sanitized copies in a server-only table keyed by a secret link's hash, managed by owner-verified server functions.
