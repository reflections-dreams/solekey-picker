# solekey-picker

A tiny static page that hosts Google Picker for the SoleKey Chrome extension.

The extension itself can't run Picker directly: MV3 forbids loading remote
scripts on extension pages, and Picker (which loads from `apis.google.com`)
won't run inside an MV3 sandboxed extension page because the sandbox has a
`null` origin. This page side-steps both by running Picker on a normal
`https://` origin and bridging the picked fileId back to the extension via
Chrome's `externally_connectable` messaging.

End users never visit this page directly — the extension opens it in a Chrome
window only during first-time file picking.

## Files

- `index.html` — loads `apis.google.com/js/api.js`, `config.js`, `app.js`
- `config.js` — holds the Picker API key (safe to publish; restricted in the
  Cloud Console to this page's origin + Picker API only) and the expected
  backup file name
- `app.js` — reads `?ext=<extensionId>` from the URL, asks the extension for
  the user's Drive OAuth token, runs Picker, posts `{fileId,fileName}` back
- `styles.css` — minimal styling

## Setup

### 1. Google Cloud Console (in the same project as the extension's OAuth client)

1. APIs & Services → Library → search "Google Picker API" → Enable.
2. Credentials → Create credentials → API key. Copy the key.
3. Edit the key:
   - **Application restrictions** → HTTP referrers (websites). Add
     `https://<your-username>.github.io/*` (origin-only wildcard). **Do NOT
     include the `/solekey-picker/` path** — Chrome's default referrer
     policy (`strict-origin-when-cross-origin`) strips the path when Picker's
     iframe calls back to Google, so a path-scoped restriction will reject
     every request with "The API developer key is invalid." The origin-level
     wildcard is still safe because each GitHub Pages user has their own
     subdomain.
   - **API restrictions** → restrict to "Google Picker API" only.

### 2. Repo

1. Fork or copy this directory into a new public GitHub repo named
   `solekey-picker`.
2. Paste the API key into `config.js` (replace `AIzaSy...REPLACE_ME`).
3. Commit + push.

### 3. GitHub Pages

1. Repo Settings → Pages.
2. Source: `Deploy from a branch`, branch `main`, folder `/ (root)`.
3. Wait ~1 minute, then visit
   `https://<your-username>.github.io/solekey-picker/`. You should see
   "Open this page from the SoleKey extension." (That's the correct
   un-bootstrapped state.)

### 4. Wire the URL into the extension

In `solekey-extension`:
- `src/manifest.json` — replace `YOUR_GITHUB_USERNAME` in
  `externally_connectable.matches`.
- `src/background/service-worker.ts` — replace `YOUR_GITHUB_USERNAME` in
  `PICKER_PAGE_URL` and `EXPECTED_PICKER_ORIGIN`.

Re-build and reload the extension.

## Why publishing the API key here is safe

The key is restricted by the Cloud Console to (a) only the Picker API and
(b) only HTTP referrers from this exact page. It can't be used by any other
origin and can't grant any file access on its own — file access requires the
user's OAuth token, which lives in the extension and is only fetched here at
runtime over Chrome's internal IPC.
