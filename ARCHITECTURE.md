# Custom Tab Organizer Chrome Extension - Architecture

## Project Overview
A Chrome extension that replaces the default new tab page with a **hybrid tab organizer** featuring:
- **Left Sidebar**: Collapsible sidebar with folder-based shortcuts
- **Chrome Features**: Extensions grid, most visited sites, recent history, search bar (all preserved)
- **Favicon icons**: Actual website icons for shortcuts (13+ per folder)
- **Glassmorphic theme**: Dark, premium aesthetic with bouncy interactions
- **Local storage**: IndexedDB (no backend)
- **Flexible**: Toggle to show/hide Chrome widgets or revert to Classic Chrome

## Tech Stack
- **Frontend**: React 18 (or vanilla JS + HTML/CSS if lighter)
- **Storage**: IndexedDB (browser's local database)
- **Icons**: Tabler Icons (via CDN) + Website favicons (actual website icons)
- **Build**: Webpack or Vite (bundled as Chrome extension)
- **Styling**: Tailwind CSS or vanilla CSS (dark theme)
- **Package Manager**: npm or yarn

## Extension Structure

```
chrome-tab-organizer/
├── public/
│   ├── manifest.json           # Chrome extension manifest v3
│   ├── icons/                  # Extension icons (16, 48, 128px)
│   └── styles/
│       └── global.css          # Global dark theme styles
├── src/
│   ├── background/
│   │   └── service-worker.js   # Background service worker (v3)
│   ├── content/
│   │   └── content.js          # Content script (if needed for tab detection)
│   ├── newtab/
│   │   ├── index.html          # New tab page HTML entry point
│   │   ├── index.js            # New tab page React root
│   │   └── App.jsx             # Main app component
│   ├── components/
│   │   ├── Sidebar.jsx         # Collapsible sidebar with folder list
│   │   ├── SearchBar.jsx       # Search/filter bar
│   │   ├── ShortcutGrid.jsx    # Grid of shortcut cards
│   │   ├── ShortcutCard.jsx    # Individual shortcut card with favicon
│   │   ├── SettingsModal.jsx   # Add/edit/delete folders & shortcuts
│   │   └── FaviconLoader.jsx   # Utility for loading website favicons
│   ├── storage/
│   │   ├── db.js               # IndexedDB initialization and helpers
│   │   ├── folders.js          # Folder CRUD operations
│   │   └── shortcuts.js        # Shortcut CRUD operations
│   ├── utils/
│   │   ├── constants.js        # Colors, sizes, default folders
│   │   ├── helpers.js          # Utility functions
│   │   └── favicon-utils.js    # Favicon extraction and caching
│   └── styles/
│       ├── global.css          # Global styles
│       ├── sidebar.css         # Sidebar styles
│       ├── shortcuts.css       # Shortcuts grid styles
│       └── animations.css      # Transitions and animations
├── webpack.config.js           # Webpack bundling config
├── package.json
└── README.md
```

## Data Model (IndexedDB)

### Store: `folders`
```javascript
{
  id: "unique-uuid",
  name: "Productivity",
  icon: "ti-briefcase",
  order: 0,
  color: "#3b82f6" (optional, for future theming),
  createdAt: timestamp,
  updatedAt: timestamp
}
```

### Store: `shortcuts`
```javascript
{
  id: "unique-uuid",
  folderId: "folder-id-reference",
  name: "Notion",
  url: "https://notion.so",
  icon: "data:image/png;base64,...", // Cached favicon as data URL or URL string
  order: 0,
  createdAt: timestamp,
  updatedAt: timestamp
}
```

### Store: `faviconCache`
```javascript
{
  domain: "notion.so",
  faviconUrl: "https://notion.so/favicon.ico",
  cachedData: "data:image/png;base64,...",
  expiresAt: timestamp + 30 days
}
```

## Component Hierarchy

```
App
├── Header
│   ├── SidebarToggle (hamburger icon)
│   ├── SearchBar
│   └── SettingsIcon (gear icon)
├── Sidebar (collapsible)
│   └── FolderButton (per folder)
│       ├── Icon
│       ├── Name
│       └── Active state styling
├── MainContent
│   ├── FolderTitle
│   └── ShortcutGrid
│       └── ShortcutCard (per shortcut)
│           ├── Favicon
│           ├── AppName
│           └── HoverState
└── SettingsModal (conditionally rendered)
    ├── TabNavigator (Folders | Shortcuts)
    ├── AddFolderForm
    ├── EditFolderForm
    ├── FoldersList
    ├── AddShortcutForm
    ├── EditShortcutForm
    └── ShortcutsList
```

## Data Flow

1. **App Initialization**
   - Service worker initializes IndexedDB
   - Load all folders from DB
   - Display first folder's shortcuts
   - Cache favicons on first load

2. **User Selects Folder**
   - Click folder in sidebar
   - Update active state
   - Query shortcuts by folderId
   - Re-render ShortcutGrid

3. **User Searches**
   - Type in SearchBar
   - Filter shortcuts in current folder (or all folders if toggled)
   - Highlight matching results

4. **User Clicks Shortcut**
   - Extract URL from shortcut object
   - Open in new tab (or current tab based on preference)

5. **User Adds Folder**
   - Open SettingsModal
   - Submit new folder form
   - Insert into DB (IndexedDB)
   - Update sidebar immediately
   - Re-render

6. **User Adds Shortcut**
   - Open SettingsModal → Add Shortcut tab
   - Submit shortcut form (name, URL, folderId)
   - Fetch favicon from URL (with fallback)
   - Cache favicon
   - Insert into DB
   - Re-render grid

## Favicon Strategy

1. **Extraction**: Use `https://icon.horse/icon/{domain}` service as fallback
2. **Caching**: Store in IndexedDB's `faviconCache` store (avoid repeated fetches)
3. **Rendering**: Display as `<img src="data:image/..." />` or `<img src="url" />`
4. **Fallback**: If favicon fails, show initials (first 1-2 chars of app name) in a colored circle

## Styling Approach

**Color Palette (Dark Mode):**
- Background: `#1a1a1a`
- Sidebar BG: `#252525`
- Card BG: `#2f2f2f`
- Text Primary: `#ffffff`
- Text Secondary: `#b0b0b0`
- Accent: `#3b82f6` (blue)
- Border: `#3a3a3a`
- Hover: `#353535`

**Transitions:**
- Sidebar collapse: 300ms ease-in-out
- Card hover: 200ms ease-out
- Search filter: 100ms ease-out

## Chrome Manifest v3 Requirements

- `manifest_version: 3`
- `permissions`: `["storage"]` (IndexedDB)
- `host_permissions`: (none, unless using favicon fetch from external URLs)
- `action`: Extension icon (for future popup if needed)
- `chrome_url_overrides`: `{ "newtab": "src/newtab/index.html" }`
- `background`: `{ "service_worker": "src/background/service-worker.js" }`
- `icons`: 16x16, 48x48, 128x128

## Session Continuity Rules

- **Always consult PROGRESS.md** before starting work
- **Never create parallel structures** — check existing `/src` layout before adding components
- **Use CLAUDE.md for session-specific context** (what was done, blockers, next steps)
- **Update PROGRESS.md after each logical chunk** of work
- **Commit code to `/home/claude/chrome-tab-organizer/src`** — don't scatter files

## Future Enhancements (Not MVP)

- Supabase cloud sync (cross-device)
- Custom folder colors/themes
- Drag-and-drop reordering
- Recently used shortcuts
- Analytics/usage tracking
- Keyboard shortcuts (Cmd/Ctrl + K for search, arrows to navigate)
- Import/export folder configs (JSON)
- Browser history integration
