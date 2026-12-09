# AIMEX: Design Tools (platform + PDF Flipbooks)

_Status: built, not yet deployed (9 Dec 2026). Copy this page into ClickUp → Platform Runbooks when it goes live, and add both hosts to the Index table (Monitor = yes)._

|                        |                                                                                                                                                                                                                                          |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Live URL(s)            | `https://tools.aimexstudio.co.za` (platform, lands on Google sign-in) · `https://embed.aimexstudio.co.za` (public flipbook viewer + `embed.js`)                                                                                          |
| Staging / preview URL  | Firebase Hosting preview channels (see Deploy → Preview)                                                                                                                                                                                 |
| Client / ClickUp list  | AIMEX STUDIO (`175499784`). Internal tool, not client work                                                                                                                                                                               |
| Purpose / users        | AIMEX team only. Tool 1, PDF Flipbooks: upload a PDF, convert it in the browser, add clickable areas, embed on client sites (GHL Custom JS/HTML element)                                                                                 |
| Stack                  | React 19 + TypeScript + Vite 8 (two builds: `dist/app`, `dist/embed`), React Router 7, Firebase JS SDK 13 (modular), PDF.js 6 (in-browser conversion), page-flip 2.0.7 (viewer; pinned, see gotchas). Fonts: Geist Variable, self-hosted |
| Auth                   | Google only, restricted to verified `@aimexstudio.co.za` accounts (checked in the app **and** in `firestore.rules` / `storage.rules`)                                                                                                    |
| Data                   | Firestore `flipbooks/{id}` (team-only). Storage `flipbooks/{id}/{rev}/pages/*.webp`, `…/thumbs/*.webp`, `…/source.pdf`, and the public manifest `flipbooks/{id}/book.json`                                                               |
| Third-party services   | None server-side. Client sites' GA4 / GTM / Meta Pixel receive events via `embed.js`. GHL forms are framed in the viewer's popup                                                                                                         |
| Cloud Functions        | None                                                                                                                                                                                                                                     |
| Hosting                | Firebase Hosting, two sites in one project: target `app` → `dist/app`, target `embed` → `dist/embed`. Project ID: TODO. Site IDs: TODO                                                                                                   |
| Repo                   | TODO: create `AimexStudio/aimex-design-tools` (default branch `main`)                                                                                                                                                                    |
| DNS / domain registrar | TODO (`aimexstudio.co.za` zone). Two custom domains, one per Hosting site                                                                                                                                                                |
| Monitored              | Not yet. Add both hosts to the Index after launch                                                                                                                                                                                        |

## Environment variables (names only)

Set in `.env` at the repo root (git-ignored). All `VITE_*` values are **bundled into the public app**: never put secrets here.

- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN` (`tools.aimexstudio.co.za`), `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`
- `VITE_EMBED_ORIGIN` (`https://embed.aimexstudio.co.za`)
- `VITE_ALLOWED_EMAIL_DOMAIN` (`aimexstudio.co.za`). If this changes, change the regex in both rules files too
- `VITE_USE_EMULATORS` (`true` only for local development)

## First-time setup (once)

Run every command on its own line, from the repo root.

1. Create a Firebase project on the **Blaze** plan (Storage needs it). Enable **Authentication → Google**, **Firestore** (production mode, region `africa-south1` if available, else `europe-west1`), and **Storage**.
2. Add a Web app in Project settings and copy its config into `.env`.
3. Create the second Hosting site: Hosting → Add another site → e.g. `aimex-embed`. Put both site IDs and the project ID into `.firebaserc` (replace the `TODO-…` values).
4. Connect custom domains: `tools.aimexstudio.co.za` → app site, `embed.aimexstudio.co.za` → embed site. Add the DNS records Firebase shows (A + TXT, plus the `_acme-challenge` TXT).
5. **Google sign-in on the custom domain** (lesson from Villa Del Mare): because `VITE_FIREBASE_AUTH_DOMAIN=tools.aimexstudio.co.za`, open Google Cloud → APIs & Services → Credentials → the auto-created **Web client**. Add origin `https://tools.aimexstudio.co.za` and redirect URI `https://tools.aimexstudio.co.za/__/auth/handler`. Also add `tools.aimexstudio.co.za` under Firebase **Authentication → Settings → Authorised domains**. Without these, Google returns `Error 400: redirect_uri_mismatch`.
6. Restrict the browser API key (Credentials → Browser key) to the websites `tools.aimexstudio.co.za`, `localhost:5173`, and the project's `web.app` / `firebaseapp.com` domains.
7. Set the bucket CORS so the viewer can fetch `book.json`: `gsutil cors set cors.json gs://<bucket>`
8. `npm install`
9. `npx firebase-tools login` (as info@aimexstudio.co.za)
10. `npm run deploy:rules`

## Local dev

```
npm install
cp .env.example .env
npm run emulators
npm run dev
npm run dev:embed
```

(Or the VS Code task **Dev: everything**.) Details in README.md.

## Deploy

1. `git checkout main && git pull`
2. `npm run typecheck`
3. `npm run lint`
4. `npm run deploy` (builds both sites, deploys both Hosting targets)
5. If rules changed: `npm run deploy:rules`
6. Verify headers on both hosts:
   - `curl -sI https://tools.aimexstudio.co.za | grep -iE "frame|content-security|nosniff|referrer|strict|permissions"`. Expect `X-Frame-Options: DENY` and a CSP with `frame-ancestors 'none'`.
   - `curl -sI https://embed.aimexstudio.co.za/f/test | grep -iE "content-security|nosniff|referrer|strict"`. Expect **no** X-Frame-Options and `frame-ancestors https:` (it must be framable).
7. Smoke test (Standards page): sign in with Google; upload a small PDF; draw a link area; save; open the viewer link; paste the embed code on a test GHL page and check it sizes itself and turns pages; check the browser console is clean on both.
8. Tag: `git tag web-$(date +%Y%m%d) && git push --tags`

**Preview / UAT:** `npm run build`, then `npx firebase-tools hosting:channel:deploy uat --expires 7d`. Add the preview domain to Firebase Authorised domains, the OAuth client and the API key's website list, or sign-in fails there. The app's CSP only frames `embed.aimexstudio.co.za`, so the editor preview shows the live viewer.

## Rollback

- **Hosting (target: under 10 minutes):** Firebase console → Hosting → pick the site → Release history → ⋮ on the last good release → **Roll back**. Each site rolls back on its own.
- **Rules:** Firestore / Storage → Rules → history → previous version → Publish. Or `git checkout <last-good> -- firestore.rules storage.rules` then `npm run deploy:rules`.
- **Flipbook content** is not versioned: a deleted flipbook can't be restored. Unpublish is the reversible option.

## Security headers status

Configured in `firebase.json` to match **01 · Standards** (HSTS, nosniff, Referrer-Policy, Permissions-Policy, CSP with `base-uri 'none'` and `object-src 'none'`). Not yet verified live.

- **App:** `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `script-src 'self' https://apis.google.com` (Google sign-in), `frame-src` allows only the embed site and Google accounts.
- **Embed (intentional exception):** no X-Frame-Options, `frame-ancestors https:` so any client site can embed it; `frame-src https:` so GHL forms open in the popup; `form-action 'none'`; `script-src 'self'`.
- Firebase serves `x-powered-by`-free responses by default.

## Known issues / gotchas

- **page-flip is pinned to 2.0.7.** It injects a `<style>` tag, which the embed CSP allows by hash (`sha256-68ovwu…` plus the empty-style hash). The same CSS is also in `embed/src/viewer.css`. If page-flip is upgraded, run `npm run csp:hash`, put the new value in the embed site's `style-src` in `firebase.json`, and refresh the copied CSS in `viewer.css`. Otherwise the browser console logs CSP violations.
- **The CSP names `embed.aimexstudio.co.za`** in the app's `frame-src`. If the embed domain changes, update `firebase.json`, `cors.json` and `VITE_EMBED_ORIGIN` together.
- **Embeds cache for up to about a minute** (`book.json` is served with `max-age=60`). "Save and update embeds" is not instant on client sites.
- **Very large PDFs** (100+ pages) take a few minutes to convert on slower laptops. Limits: 100 MB, 200 pages.
- **Firestore 1 MB document limit:** page text is capped at 2,500 characters per page so a 200-page flipbook stays under it.
- **Search engines:** the viewer is `noindex` so the embed domain doesn't compete with client sites. Each page's text is in the viewer as a hidden text layer for screen readers.
- Not tested yet against the real Firebase emulators or a live project (the build sandbox couldn't download them). The UI, PDF conversion, viewer, `embed.js` and the CSP were tested with Playwright.

## Change history

Linked automatically by `[Change]` tickets in Dev Projects (search "Design Tools").
