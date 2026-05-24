# CLAUDE.md - Session Context & Decisions

## Current Session Goal
Build a Chrome extension that replaces the new tab page with a custom tab organizer featuring:
- Collapsible sidebar with folder-based shortcuts
- Favicon icons from actual websites
- Dark minimalistic theme
- Local IndexedDB storage
- Search/filter bar at top

## Design Decision Summary

## Design Decision Summary

### Layout Architecture
- **Hybrid Approach**: Sidebar (220px left) + Chrome features (right side, full-featured)
- **Sidebar**: Collapsible, shows folders, selections display shortcuts
- **Main Area**: Preserves all Chrome features (extensions grid, most visited, history, search)
- **Navigation**: Toggle button to collapse sidebar, settings for layout customization
- **Flexibility**: Settings panel allows toggling Chrome widgets on/off or reverting to "Classic Chrome"

### Data Storage
- **Choice**: IndexedDB (local browser storage)
- **Reasoning**: No backend complexity, instant sync, zero privacy concerns, perfect for personal use
- **Future**: Can add Supabase later for cloud sync if needed

### Folder Structure
- 6-10 folders max (user-defined)
- 13+ shortcuts per folder (scrollable)
- Example folders: Productivity, Coding Tools, Content Creation, Sales/Marketing, Finance, Learning

### Favicon Strategy
- Extract favicons from actual website URLs
- Cache in IndexedDB to avoid repeated fetches
- Fallback to initials (colored circle) if favicon fails
- Use `https://icon.horse/icon/{domain}` as external fallback

### Theme & Colors (Glassmorphic)
- Background gradient: `#0f0f0f` → `#1a1a1a`
- Glass effects: `rgba(37-47, 37-47, 37-47, 0.65-0.8)` with `backdrop-filter: blur(8-12px)`
- Accent: `#3b82f6` (bright blue), gradient to `#8b5cf6` (purple)
- Text: `#ffffff` (white), `#b0b0b0` (secondary), `#808080` (tertiary)
- Hover/Active states: Glow effects, scale transforms, border highlights
- Glassmorphic borders: `rgba(255,255,255,0.1)` with blue tint on hover

## Tech Stack Finalized
- **Frontend**: React 18 (for state management and component composition)
- **Storage**: IndexedDB (native browser API for folders/shortcuts)
- **Chrome APIs**: `chrome.management` (extensions), `chrome.topSites` (visited), `chrome.history` (recent)
- **Icons**: Tabler Icons (outline set) + actual website favicons
- **Styling**: Vanilla CSS (glassmorphic dark theme, bouncy interactions)
- **Build**: Webpack or Vite (bundled extension)
- **Manifest**: Chrome Manifest v3

## Key Constraints & Rules

1. **No Backend**: This is local-only. All data persists in user's browser IndexedDB.
2. **Favicon Reliability**: Must handle failures gracefully (fallback to initials + colored circle).
3. **Collapsible Sidebar**: Must have smooth animation on collapse/expand (300ms).
4. **Search Across Current Folder**: Search filters shortcuts within the selected folder only.
5. **Edit/Manage UI**: SettingsModal allows add/edit/delete folders and shortcuts.
6. **New Tab Replacement**: Must use `chrome_url_overrides` in manifest to replace default new tab.

## Work Breakdown (Rough Phases)

### Phase 1: Core Scaffold & Storage (Session 1)
- [ ] Initialize project structure with Webpack/Vite config
- [ ] Create manifest.json (v3) with newtab override
- [ ] Set up IndexedDB initialization (db.js, folders.js, shortcuts.js)
- [ ] Create default folders in IndexedDB on first run
- [ ] Build basic HTML entry point for new tab page

### Phase 2: UI Components (Session 1-2)
- [ ] Build Sidebar component (folder list, toggle, active state)
- [ ] Build SearchBar component (input + filter logic)
- [ ] Build ShortcutGrid and ShortcutCard components (with favicon rendering)
- [ ] Build FolderTitle display
- [ ] Implement responsive grid layout (desktop, tablet, mobile)

### Phase 3: Interactions & Data Flow (Session 2)
- [ ] Connect sidebar folder selection to shortcut display
- [ ] Implement search/filter logic
- [ ] Add click handlers to open shortcuts in new tab
- [ ] Build SettingsModal for add/edit/delete operations

### Phase 4: Polish & Testing (Session 2-3)
- [ ] Favicon caching and fallback logic
- [ ] Smooth animations (sidebar collapse, card hover)
- [ ] Error handling (missing URLs, favicon load failures)
- [ ] Local testing in Chrome (load unpacked extension)
- [ ] Bug fixes and refinements

## Immediate Next Steps (From Here)

1. **Generate Claude Design mockups** (user will do this in Claude Design tool)
2. **Review design approval** (user confirms UI matches expectations)
3. **Start Claude Code session** with Phase 1 (scaffold + IndexedDB setup)
4. **Follow PROGRESS.md** for session tracking

## Known Unknowns / Questions

- **Favicon fetch domain**: Should we use `icon.horse` service, or pure client-side favicon extraction?
  - **Decision**: Use `icon.horse` as fallback if client-side fails (safest approach)
- **Search scope**: Should search look within current folder only, or all folders?
  - **Decision**: Current folder only (cleaner UX, faster)
- **Edit UI**: Modal, sidebar panel, or inline editing?
  - **Decision**: Modal with tabs (Add Folder, Add Shortcut, Manage)

## Blockers
None currently. Design is locked, tech stack is chosen, we're ready to build.

## References
- Chrome Manifest v3 Docs: https://developer.chrome.com/docs/extensions/mv3/
- IndexedDB MDN: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API
- React Docs: https://react.dev
