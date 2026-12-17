# Make the app header sticky with a scrollable body

## Scope

Restructure the app shell in `App.tsx` from a full-page-scrolling layout into a full-viewport flex column. The `Header` and the offline/error status banners stay pinned at the top; only the `<main>` content area becomes the scrollable region (`overflow-y: auto`). This applies across all views (Skills, Focused Practice, Settings), since they all share the shell. Achieve this with layout restructuring only — no `position: sticky`, no `z-index`, no `!important`.

## Files

- `frontend/src/components/App/App.module.scss` (`.shell` becomes a full-height flex column; `.main` gets `flex: 1; overflow-y: auto; min-height: 0`)
- `frontend/src/components/App/App.tsx` (only if markup needs adjustment; banners must remain between header and main)
- `frontend/src/index.scss` (ensure `html`, `body`, `#root` allow the shell to fill the viewport without introducing page-level scrollbars)
- `frontend/src/components/Header/Header.module.scss` (only if it relies on page-scroll assumptions)

## Done when

- Scrolling on the Skills page scrolls only the skill list body; the header (brand, nav, username) remains fully visible at the top.
- Same behavior on Focused Practice and Settings views.
- Offline and error banners remain visible pinned under the header while the body scrolls.
- No page-level scrollbar exists on any view; `document`/`body` do not scroll.
- No `z-index` and no `!important` introduced in any touched SCSS.
- Full test suite and lint pass (`pnpm test`, lint, prettier check).

## Tests to write

- UX test (if the existing testing setup supports it): rendering `App` with a logged-in user, the header and banners are siblings above the scrollable `<main>` in the DOM order. Pure logic tests are not applicable here since this is layout-only work.

## Out of scope

- Sorting changes on the Skills page (see `skills-sort-by-streak.md`).
- Per-page internal scrolling beyond `<main>` (e.g. scrolling inside the skill cards themselves).
- Any visual redesign of the header or banners.
