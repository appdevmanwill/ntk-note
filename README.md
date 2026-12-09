# NTK Notes

A browser-based note workspace with notebooks, Markdown, checklists, search, exports, and a notification center. Notes are kept in this browser. Firebase enables optional Google sign-in, sharing and cloud sync; the build has no server to run. Keep a separate export before clearing browser data or changing devices.

## Local checks

Use Node 22 or later:

```sh
npm ci
npx tsc --noEmit
node --env-file=.env.example node_modules/vite/bin/vite.js build
```

The example Firebase values are placeholders, not a working cloud account. For a real development build, use a separate authorized Firebase project configured by its owner. Do not deploy these test builds or use production credentials for the smoke test.

To repeat the offline edit regression in Chromium, install Playwright in a separate test tool directory, run its browser installer, and set `PLAYWRIGHT_MODULE` to its absolute `playwright/index.mjs` path. Set `CHROMIUM_PATH` only if you want to use an existing Chromium executable. From this repository run:

```sh
node tests/smoke-note-sync.mjs
```

The smoke test starts from a fictional already-synced note. It edits the note with connectivity disabled, closes the tab before the cloud write timer expires, and confirms that the new title and the pending sync survive reopening. It does not connect to Firebase or verify live sync.
