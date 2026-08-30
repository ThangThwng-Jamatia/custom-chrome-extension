# Custom Chrome Tab — Custom New Tab / Shortcut Manager

A lightweight, offline-first New Tab replacement built with React and IndexedDB. It organizes links into folders, provides a Home tab for pinned shortcuts, caches favicons locally, and is packaged to run as a Chrome extension (unpacked/distributable build in `dist/`).

Built for users who want a fast, customizable grid of links instead of the browser default New Tab.

---

## Features

- Folder-based shortcut management (create, edit, delete)
- Home tab with pinned shortcuts
- IndexedDB persistence (folders, shortcuts, favicons, pinned items)
- Favicon fetching + local caching
- Quick-add floating button and search/filtering
- Settings modal (folder reordering, editing)
- React single-page app, packaged with Webpack

---

## Quick links

- Architecture notes: `ARCHITECTURE.md`
- Developer notes: `DEVELOPER.md`
- Progress / roadmap: `PROGRESS.md`
- Core DB implementation: `src/db/index.js`
- Main app: `src/App.jsx`
- Build config: `webpack.config.js`

---

## Getting started (development)

1. Clone the repo
   - git clone https://github.com/ThangThwng-Jamatia/custom-chrome-extension.git
   - cd custom-chrome-extension

2. Install dependencies
   - npm install

3. Run a development server (if provided)
   - npm run start
   - If `npm run start` is not present, check `package.json` / `DEVELOPER.md` for the project's dev script. `npm run` will list available scripts.

4. Build for production
   - npm run build
   - The build output is typically placed in `dist/` (see `webpack.config.js` to confirm).

Notes:
- If `start`/`build` scripts differ, consult `package.json` or `DEVELOPER.md` for exact commands.

---

## Load the extension in Chrome (unpacked)

1. Build the project: `npm run build`
2. Open Chrome → chrome://extensions
3. Enable "Developer mode" (top-right)
4. Click "Load unpacked" and select the `dist/` folder (or the folder indicated by `webpack.config.js`)
5. Open a new tab to see the custom New Tab UI (or configure the manifest to replace the default New Tab)

---

## Data model (IndexedDB)

This app uses IndexedDB via `src/db/index.js`. Database name and object stores:

- DB name: `CustomChromeTab`
- Version: (managed in code) — check `src/db/index.js`
- Object stores:
  - `folders` — folder records (keyPath: `id`)
  - `shortcuts` — shortcut records (keyPath: `id`, index `folderId`)
  - `favicons` — favicon cache (keyPath: `domain`)
  - `pinnedShortcuts` — pinned items for Home tab (keyPath: `id`)

Default folders seeded on first run (see `src/App.jsx`):
- Productivity
- Coding Tools
- Content Creation
- Sales & Marketing
- Finance
- Learning

---

## How the UI is organized (quick)

- `src/index.jsx` — app entry
- `src/App.jsx` — main application logic (tabs, DB init, state)
- `src/components/` — UI components: Sidebar, SearchBar, ShortcutGrid, ShortcutCard, HomeTab, SettingsModal, etc.
- `src/db/index.js` — IndexedDB wrapper and API
- `src/styles/` — CSS styles
- `public/` — static assets and extension manifest (icons, manifest.json) — check this directory before loading extension

Runtime flow:
- On first run App initializes the DB and seeds default folders.
- Selecting a folder loads shortcuts from IndexedDB (`getShortcutsByFolder`).
- Shortcuts and favicons are stored and retrieved by the small DB wrapper; the UI components call these APIs.

---

## Contributing

Guidelines:
- Read `DEVELOPER.md` for environment specifics, exact npm scripts, and packaging steps.
- Open issues or pull requests with a clear description and screenshots if UI-related.
- When changing storage schema (DB version or stores), update `ARCHITECTURE.md` and include migration notes.

Suggested workflow:
- Fork → branch → implement → test locally → open PR
- Keep changes scoped and update docs/architecture when behavior or persistence changes.

---

## Troubleshooting

- App fails to load / blank page: open DevTools Console for errors (missing build artifacts, incorrect script).
- Data not appearing: check IndexedDB in DevTools → Application → IndexedDB → `CustomChromeTab`.
- Reset data during development: clear IndexedDB for the app origin or delete the DB in DevTools.
- Build output not found in `dist/`: check `webpack.config.js` and `package.json` scripts.

---

## Tests & linting

- Check `package.json` for `test`, `lint`, and other maintenance scripts.
- If there are none, consider adding unit tests and linters as part of contributions.

---

## Security & privacy

- This extension stores data locally in the browser (IndexedDB). No server-side storage or network syncing is implemented by default.
- Favicons are fetched from the web when you add shortcuts — consider privacy and CSP when packaging.

---

## License

No LICENSE file was found in the repository root at the time this README was prepared. Add a LICENSE (e.g., MIT) to make the project's license explicit before distribution.

---

## Contact / Support

For issues or questions, open an issue in this repository or contact the maintainer (check the repo owner profile).

---

## Example questions you might ask here

- Which npm scripts should I run for local development vs. building (check `DEVELOPER.md`)?
- Is `dist/` the final folder to load as an unpacked extension, or is there a packaging step?
- Are there plans to add cloud sync (Chrome sync / external backend) or keep local-only storage?
- Where should I add automated tests for DB functions (suggest `src/db/index.test.js`)?

---

Thanks — if you want, I can:
- Create this README.md file in the repository for you, or
- Add a short "How to load the extension" snippet to `DEVELOPER.md` or a separate QUICKSTART file.
