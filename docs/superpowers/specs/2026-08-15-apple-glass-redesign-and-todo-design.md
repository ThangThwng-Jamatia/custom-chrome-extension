# Apple-Style Liquid Glass Redesign + To-Do List Feature

**Date:** 2026-08-15
**Status:** Approved

## Goal

Replace the extension's current dark glassmorphic theme with an Apple-style white
liquid glass theme (frosted panels, soft glows, spring animations), and add a
persistent to-do list feature accessible as its own sidebar tab.

## Scope

- Full visual redesign: CSS/token rewrite only. No changes to IndexedDB schema for
  existing entities (folders, shortcuts, pinned shortcuts), no changes to Chrome API
  usage, no changes to component logic/state machines beyond what's needed to host
  the new tab.
- New to-do feature: new component, new IndexedDB store, wired into existing
  `activeTab` navigation.
- Theme is a full replacement (no dark/light toggle). No cloud sync. No multiple
  named to-do lists, no due dates/priorities — single running checklist only.

## 1. Design Tokens (`src/styles/global.css`)

Replace the `:root` token block and base body styles:

- `--bg-base`: light gradient, `#f5f5f7` → `#eceef2`
- `--glass-surface`: `rgba(255,255,255,0.6)`, `--glass-surface-2`: `rgba(255,255,255,0.75)`
  (used with `backdrop-filter: blur(20px) saturate(180%)`)
- `--border`: `rgba(0,0,0,0.06)`, `--border-hover`: `rgba(0,113,227,0.25)`
- `--text-primary`: `#1d1d1f`, `--text-secondary`: `#6e6e73`, `--text-tertiary`: `#a1a1a6`
- `--accent`: `#0071e3`, `--accent-hover`: `#0077ed`, gradient accent
  `linear-gradient(135deg,#0071e3,#5e9eff)`
- `--shadow-sm/md/lg`: soft diffuse shadows, e.g. `0 8px 30px rgba(0,0,0,0.08)`
- `--radius-sm/md/lg/xl`: bumped up (10/14/18/24px)
- `--ease-liquid`: `cubic-bezier(0.34, 1.56, 0.64, 1)` (spring overshoot, used for
  hover/press/expand/collapse transitions across all components)
- Font stack: `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text",
  "Inter", "Segoe UI", sans-serif` — drop the Outfit Google Fonts import, add Inter
  as the closest free web-safe match to SF Pro (per existing
  `sfpro-alternatives.html` exploration), self-hosted or via Google Fonts import.
- Add two fixed, large, low-opacity blurred radial-gradient "blob" divs behind the
  app shell (blue + purple/pink tint) with a slow (20s+) drifting keyframe
  animation, to produce the ambient liquid depth glow seen in the reference images.
- Add a reusable `.glass-panel` utility class (background, blur, border, shadow,
  radius) that components adopt instead of ad hoc rules.
- Scrollbar restyled for light theme (dark thumb at low opacity).

## 2. Component Restyle (CSS only, one file each)

Restyle in place, no JSX logic changes except where noted in section 3/4:

- `App.css` — app shell, toolbar, tab-nav pills, FAB button, edit-modal
- `Sidebar.css` — glass panel sidebar, pill nav items, active-state glow,
  collapse/expand using `--ease-liquid`
- `SearchBar.css`, `ShortcutGrid.css`, `ShortcutCard.css` — glass cards, soft
  hover lift (scale 1.02 + shadow bloom), icon tray
- `HomeTab.css` — hero clock/greeting/search glass styling, pinned grid cards
- `SettingsModal.css`, `EditModal.css` — glass modal, pill tabs, spring-in
  open animation

Icons: keep inline SVGs (no new icon library dependency) but normalize to a
consistent rounded-outline style (2px stroke, rounded caps/joins) matching Tabler's
look, swapping the current mixed-weight path icons.

## 3. To-Do Feature — Data Layer (`src/db/index.js`)

- Bump `DB_VERSION` from 2 to 3.
- Add `TODOS_STORE = 'todos'`; in `onupgradeneeded`, create it if missing:
  `keyPath: 'id'`, index on `order`.
- Record shape: `{ id, text, completed: boolean, order: number, createdAt }`.
- New exported functions, following the existing store's promise pattern:
  `getTodos()`, `addTodo(todo)`, `updateTodo(id, updates)`, `deleteTodo(id)`,
  `deleteCompletedTodos()` (bulk-clear helper).

## 4. To-Do Feature — UI (`src/components/TodoTab.jsx` + `src/styles/TodoTab.css`)

New component, modeled on `HomeTab.jsx`'s existing patterns (local state + DB
sync + drag-to-reorder):

- Header: "To-Do" title + live count of remaining items.
- Add row: text input + Enter-to-add (or a small "+" button), autofocus when tab
  opens.
- List: each row = drag handle (reuses HomeTab's native HTML5 drag pattern) +
  custom checkbox (animated liquid fill/checkmark draw-in on check) + text
  (strikethrough + fade-to-tertiary-color on completed) + delete button
  (appears on row hover).
- Empty state: simple centered glass illustration/text ("Nothing to do yet").
- Footer: "`N` completed" with a "Clear completed" text button when count > 0.
- All persistence goes through the new db functions; optimistic local state
  update then background save, matching HomeTab's `loadPinned`-after-mutate
  pattern.

## 5. Navigation Wiring (`src/App.jsx`, `src/components/Sidebar.jsx`)

- Sidebar becomes always-rendered (not gated behind `activeTab === 'folders'`),
  since it now hosts navigation to Home / Folders / To-Do rather than only
  folder selection.
- Sidebar gets a top nav section with three items: Home, Folders (expands to
  show the folder list beneath it when active, as today), To-Do — using the
  existing `activeTab` state in `App.jsx` (already a free-form string, no
  refactor needed) extended with the `'todo'` value.
- Top toolbar's hamburger/search/settings visibility logic keyed off
  `activeTab === 'folders'` is preserved as-is; search bar stays folder-scoped
  per existing behavior (unchanged — out of scope).
- `activeTab === 'todo'` renders `<TodoTab />` in the main content area,
  parallel to the existing `home`/`folders` branches.

## Out of Scope

- Dark mode / theme toggle
- Multiple named to-do lists, due dates, priorities, subtasks
- Cloud sync for todos or anything else
- Changes to favicon fetching, Chrome API usage, or the folders/shortcuts data
  model
