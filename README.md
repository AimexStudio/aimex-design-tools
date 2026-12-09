# Aimex Design Tools

Internal AIMEX Studio platform for producing client deliverables. Team members sign in with Google, and only people on the team list can get in: admins add and remove them on the **Team access** page. New tools are added to the platform over time, and the team suggests and votes on them on the **Suggestions** page.

**Tool 1: PDF Flipbooks.** Upload a PDF. It is converted to a page-turning flipbook in the browser, and you get embed code for any client website (GoHighLevel included).

| Site                      | Purpose                                    | Framable                     |
| ------------------------- | ------------------------------------------ | ---------------------------- |
| `tools.aimexstudio.co.za` | The platform (team only, Google sign-in)   | No (`X-Frame-Options: DENY`) |
| `embed.aimexstudio.co.za` | Public flipbook viewer + `embed.js` loader | Yes, by any HTTPS site       |

Both are Firebase Hosting sites in one Firebase project, built from this repo.

---

## How it works

```
Team member ──▶ tools.aimexstudio.co.za (React app)
                 │ 1. PDF.js renders each page to WebP in the browser (no server)
                 │ 2. Uploads pages + thumbnails (+ optional PDF) to Cloud Storage
                 │ 3. Saves the record to Firestore (team-only)
                 └ 4. Writes a public manifest: flipbooks/{id}/book.json

Client site ──▶ <div data-aimex-flipbook="{id}"> + embed.js
                 └ iframe ▶ embed.aimexstudio.co.za/f/{id}
                             └ reads book.json + page images from Cloud Storage
```

- **No Cloud Functions or servers.** Conversion runs in the team member's browser, so the only running costs are Hosting, Firestore and Storage.
- **The viewer never touches Firestore.** It reads one public JSON file. Unpublishing replaces that file with `{status: "unpublished"}`; deleting removes it.
- **Analytics:** the viewer posts events to `embed.js`, which forwards them to the host page's GA4 (`gtag`), Tag Manager (`dataLayer`) and Meta Pixel (`fbq`). Events: `flipbook_open`, `flipbook_page_view`, `flipbook_click`, `flipbook_download`, `flipbook_complete`.

## Project layout

```
src/
  app/            entry, router, auth gate
  platform/       shell (sidebar), overview page, sign-in, tool registry
  components/     shared UI: Button, Field, Dialog, Toast, CopyField, Icon …
  styles/         tokens.css (all colour/type/space/motion values), base.css, components.css
  lib/            firebase, auth (Google + domain check), env, formatting
  tools/flipbook/ the PDF Flipbook tool (pages, conversion, data layer, clickable-area editor)
embed/
  index.html      viewer page (served for /f/{id})
  src/viewer.ts   the viewer
  public/embed.js loader that client sites include
firebase.json     both Hosting sites, security headers, emulators
firestore.rules   team-only access
storage.rules     public read for flipbooks/**, team-only writes with type/size limits
cors.json         bucket CORS (the viewer fetches book.json cross-origin)
```

## Access control

- **Team list:** Firestore `members/{email}` (`role: admin | member`, `active`). `firestore.rules` and `storage.rules` check it on **every request**, so removing someone ends their access immediately, even in an open tab.
- **Owners** (`gerald@aimexstudio.co.za`) are permanent admins: hard-coded in `isOwner()` in both rules files and in `VITE_OWNER_EMAILS`. Keep all three in step. An owner's own record is created on first sign-in.
- **Admins** add, remove and change the role of anyone except themselves and the owner, and set the status of suggestions.
- Outside addresses (e.g. a freelancer's Gmail) can be added, with an explicit confirmation.
- `storage.rules` reads the team list through `firestore.get()`. On the first deploy the Firebase CLI asks to let Storage read Firestore: answer **Yes**.

## Local development

Requirements: Node 20+, Java 17+ (for the Firebase emulators), VS Code with the recommended extensions (you're prompted when you open the folder).

Run each command on its own line:

```bash
npm install
cp .env.example .env
```

**Against the emulators (no real data touched):** set `VITE_USE_EMULATORS=true` and `VITE_EMBED_ORIGIN=http://localhost:5174` in `.env`, then in VS Code run the task **Dev: everything** (Terminal → Run Task), or in three terminals:

```bash
npm run emulators
npm run dev
npm run dev:embed
```

- Platform: http://localhost:5173 (sign in with the emulator's fake Google account: use any `@aimexstudio.co.za` address)
- Viewer: http://localhost:5174/f/{id}
- Emulator UI: http://localhost:4000

**Checks before every commit:** the **Check: typecheck + lint** task, or `npm run typecheck` then `npm run lint`.

## Adding a tool

1. Create `src/tools/<tool-id>/index.tsx` exporting a `ToolDefinition` (name, one-sentence summary, icon, base path, routes). Lazy-load its pages like `src/tools/flipbook/index.tsx` does.
2. Add it to the `tools` array in `src/platform/registry.ts`. The sidebar, overview page and routes pick it up.
3. Give its data its own Firestore collection and Storage folder, and add a `match` block for each in `firestore.rules` / `storage.rules` (everything else is denied by default).
4. Build with the shared components and tokens only: no raw hex values or one-off sizes in tool code.
5. If the tool embeds anything new or calls a new service, add its domain to the CSP in `firebase.json`.

## Branding

Brand values come from aimexstudio.co.za: AIMEX orange `#F55E27`, logo red `#E54019`, navy `#000321`, and the Barlow typeface (self-hosted through `@fontsource/barlow`). They all live in `src/styles/tokens.css`. The brand orange is too light for white text, so buttons and links use a deeper step of the same hue (`--signal-600`, 4.9:1 on white).

The logo files are generated from the live site. Run this once after cloning, then commit the files it writes:

```bash
npm run brand:assets
```

It downloads the logo, trims it, and writes `public/brand/aimex-logo.png`, `public/brand/aimex-mark.png` (the A mark, used as the app icon) and `public/favicon.png`. Until it has run, the sidebar shows "AIMEX Studio" as text and the favicon falls back to `public/favicon.svg`.

## Using a flipbook on a client site

**GoHighLevel:** add a **Custom JS/HTML** element and paste the **Embed code** from the flipbook's page:

```html
<div data-aimex-flipbook="FLIPBOOK_ID"></div>
<script src="https://embed.aimexstudio.co.za/embed.js" async></script>
```

It sizes itself to the page width (two-page spread on desktop, one page on phones), and works on any HTTPS site. For builders that strip scripts, use the **Iframe** snippet instead (fixed proportions, no analytics forwarding). The **Link** opens a full-screen viewer for emails and social posts.

For lead capture, paste the GHL form's embed URL into **Settings → Form popup URL**, then draw a **Form popup** clickable area over the sign-up button in the PDF.

## Deploy and operations

See **RUNBOOK.md** for first-time setup, deploy, rollback and the security header set. It follows the format of the AIMEX Platform Runbooks in ClickUp; copy it there when the platform goes live.
