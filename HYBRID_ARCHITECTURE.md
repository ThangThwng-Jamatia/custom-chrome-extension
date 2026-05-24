# Hybrid New Tab Architecture - Chrome Tab Organizer

## Design Philosophy
**Best of both worlds**: Your organized sidebar for quick access + Chrome's built-in features (extensions, AI, suggestions, history) in a secondary panel.

---

## Layout Structure

### Option A: Sidebar + Chrome Default (RECOMMENDED)
```
┌─────────────────────────────────────────────────────────────┐
│ [☰ Toggle] [Search] [⚙ Settings]      [Chrome UI Elements] │
├──────────────┬──────────────────────────────────────────────┤
│              │                                              │
│   Sidebar    │  Chrome Default New Tab (Full Featured)     │
│   Folders    │  - Google Search Bar                        │
│   Shortcuts  │  - Chrome Extensions Grid                  │
│              │  - Suggestions / History                    │
│              │  - Most Visited Sites                       │
│              │  - Custom Theme/Background                  │
│              │                                              │
└──────────────┴──────────────────────────────────────────────┘
```

**Advantages:**
- Full sidebar always visible (or collapsible)
- Chrome features stay intact (extensions, suggestions, history)
- User keeps all Chrome personalization
- Settings toggle allows switching layouts

---

## Technical Implementation Strategy

### Method 1: Inject Sidebar Into Chrome's Default Tab (BEST)
Instead of replacing the entire new tab page, we **inject a sidebar into Chrome's existing new tab** using a content script.

```
1. Don't override chrome_url_overrides
2. Use content script to inject sidebar HTML into Chrome's page
3. Sidebar floats/attaches to left side
4. Chrome features remain untouched on right side
5. CSS flexbox layout: sidebar (fixed width) + chrome content (flex-1)
```

**Manifest Config:**
```json
{
  "content_scripts": [
    {
      "matches": ["chrome://newtab/*"],
      "js": ["src/content/inject-sidebar.js"],
      "css": ["src/styles/sidebar-inject.css"]
    }
  ],
  "permissions": ["activeTab", "scriptingInitiate", "storage"]
}
```

**Pros:**
- Chrome features completely preserved
- Non-invasive injection
- User can still customize Chrome theme/background
- Sidebar takes ~220px, Chrome gets rest

**Cons:**
- Content scripts have limited access to `chrome://` pages
- May need special handling

### Method 2: Replace Tab + Embed Chrome Features (ALTERNATIVE)
Replace the new tab page but intentionally embed Chrome's key features.

```
1. Override chrome_url_overrides with custom HTML
2. Use chrome.management API to fetch extensions list
3. Use chrome.topSites API to get most visited
4. Use chrome.history API to get recent history
5. Recreate extension grid, suggestions, and history widgets
6. Layout: Sidebar (left) + Chrome-like content (right)
```

**Manifest Config:**
```json
{
  "chrome_url_overrides": {
    "newtab": "src/newtab/index.html"
  },
  "permissions": ["management", "topSites", "history", "storage"],
  "host_permissions": []
}
```

**Pros:**
- Full control over layout
- Can customize Chrome feature widgets
- Better integration with sidebar
- Cleaner, more cohesive design

**Cons:**
- Must maintain Chrome widgets (extensions, history, suggestions)
- User's Chrome theme/background not visible (we control background)
- More code to maintain

---

## RECOMMENDED APPROACH: Method 2 (Hybrid Replacement)

### Why?
1. **Cleaner**: Single page, unified design language
2. **Integrated**: Sidebar + Chrome features in one cohesive UI
3. **Customizable**: We control the layout and can optimize space
4. **Flexible**: Easy to add toggle for "Classic Chrome" mode

---

## Hybrid New Tab Layout (Full Width)

```
┌─────────────────────────────────────────────────────────┐
│ [☰ Sidebar Toggle] [Search Bar] [⚙ Settings]           │
├──────────────┬─────────────────────────────────────────┤
│              │                                         │
│   Sidebar    │ Main Content Area                      │
│   (220px)    │ ┌──────────────────────────────────┐  │
│              │ │ Quick Access Widgets             │  │
│  Folders     │ │ - Extensions Grid (3-4 cols)     │  │
│  - Prod      │ │ - Most Visited (3-4 cols)        │  │
│  - Code      │ │ - Recent History (scrollable)     │  │
│  - Content   │ │ - Suggestions                     │  │
│  - Sales     │ │                                   │  │
│  - Finance   │ │ Search Box (Google / Chrome AI)  │  │
│  - Learning  │ │                                   │  │
│              │ └──────────────────────────────────┘  │
│ Shortcuts    │                                         │
│ Grid         │ Or: Show Selected Folder Shortcuts    │
│ (when        │ ┌──────────────────────────────────┐  │
│  folder      │ │ Productivity Folder              │  │
│  selected)   │ │ - Notion, Obsidian, Linear, etc  │  │
│              │ │ (Replaces Chrome widgets)         │  │
│              │ └──────────────────────────────────┘  │
│              │                                         │
└──────────────┴─────────────────────────────────────────┘
```

---

## Component Structure (Hybrid Mode)

```
App.jsx
├── Header
│   ├── SidebarToggle (hamburger)
│   ├── SearchBar (Google-style)
│   └── SettingsIcon
├── Sidebar (collapsible, 220px)
│   └── FolderList
│       ├── Folder Button (Productivity, etc.)
│       └── Active folder shows shortcuts
├── MainContent (flex-1, scrollable)
│   ├── DefaultView (when no folder selected)
│   │   ├── ExtensionsGrid (from chrome.management API)
│   │   ├── MostVisitedWidget (from chrome.topSites API)
│   │   ├── RecentHistoryWidget (from chrome.history API)
│   │   └── SuggestionsWidget (Chrome's own suggestions)
│   │
│   └── FolderView (when folder selected)
│       ├── ShortcutsGrid (from IndexedDB)
│       └── ShowChromeWidgetToggle
│
└── SettingsModal
    ├── TabNavigator
    │   ├── Manage Folders
    │   ├── Manage Shortcuts
    │   └── Layout Settings
    │       ├── Toggle: Show/Hide Extensions Grid
    │       ├── Toggle: Show/Hide History
    │       ├── Toggle: "Classic Chrome" Mode (loads original new tab)
    │       └── Sidebar Width Slider
```

---

## Data Flow (Hybrid)

### Default State (No Folder Selected)
1. User opens new tab
2. Sidebar shows folders list
3. Main content shows Chrome features:
   - Extensions grid (via `chrome.management.getAll()`)
   - Most visited sites (via `chrome.topSites.get()`)
   - Recent history (via `chrome.history.search()`)
   - Google search bar
   - Chrome suggestions

### Folder Selected State
1. User clicks folder in sidebar
2. Main content switches to show:
   - Folder title
   - Shortcuts grid from IndexedDB
   - Option to toggle back to Chrome features
3. Sidebar remains visible with active folder highlighted

### Settings Toggle: "Classic Chrome Mode"
1. User toggles "Use Classic Chrome New Tab" in settings
2. Extension stops injecting sidebar
3. Falls back to original Chrome new tab
4. User can re-enable in settings anytime

---

## Chrome APIs Integration

### 1. Extensions Grid
```javascript
// src/services/chrome-management.js
export async function getExtensions() {
  return new Promise((resolve) => {
    chrome.management.getAll((extensions) => {
      const apps = extensions.filter(ext => ext.type === 'hosted_app' || ext.type === 'platform_app');
      resolve(apps.slice(0, 12)); // Limit to 12 for grid
    });
  });
}

// Usage in React
useEffect(() => {
  getExtensions().then(setExtensions);
}, []);
```

**Permissions needed:**
```json
"permissions": ["management"]
```

### 2. Most Visited Sites
```javascript
// src/services/chrome-topsites.js
export async function getMostVisited() {
  return new Promise((resolve) => {
    chrome.topSites.get((sites) => {
      resolve(sites.slice(0, 8)); // 8 most visited
    });
  });
}
```

**Permissions needed:**
```json
"permissions": ["topSites"]
```

### 3. Recent History
```javascript
// src/services/chrome-history.js
export async function getRecentHistory() {
  return new Promise((resolve) => {
    chrome.history.search({
      text: '',
      maxResults: 20,
      startTime: Date.now() - (7 * 24 * 60 * 60 * 1000) // Last 7 days
    }, (results) => {
      resolve(results);
    });
  });
}
```

**Permissions needed:**
```json
"permissions": ["history"]
```

### 4. Search Integration
- Default search bar points to Google
- Or integrate with Chrome's omnibox API for suggestions
- User keeps their default Chrome search engine preference

---

## Settings Panel (New Feature)

### Hybrid Mode Settings Tab
```
┌─────────────────────────────────────┐
│ Layout Settings                     │
├─────────────────────────────────────┤
│ ☑ Show Extensions Grid              │
│ ☑ Show Most Visited Sites           │
│ ☑ Show Recent History               │
│ ☑ Show Suggestions                  │
│ ☑ Show Sidebar                      │
│                                     │
│ Sidebar Width: [────●─────] 220px   │
│                                     │
│ [ ] Use Classic Chrome New Tab      │
│     (Disable organizer, restore     │
│      default new tab)               │
│                                     │
│ [Save Preferences]                  │
└─────────────────────────────────────┘
```

---

## Responsive Behavior (Hybrid)

### Desktop (1024px+)
- Sidebar: 220px fixed
- Main content: Flex-1 (responsive)
- Chrome widgets: 3-4 columns
- Shortcuts: 5 columns

### Tablet (768-1023px)
- Sidebar: Collapsible (toggle)
- Main content: Full width when sidebar hidden
- Chrome widgets: 2-3 columns
- Shortcuts: 3-4 columns

### Mobile (under 768px)
- Sidebar: Hidden by default, toggleable overlay
- Main content: Full width
- Chrome widgets: 1-2 columns
- Shortcuts: 2-3 columns
- Stacked layout (widgets stack vertically)

---

## Manifest v3 Config (Hybrid Mode)

```json
{
  "manifest_version": 3,
  "name": "Tab Organizer Pro",
  "version": "1.0.0",
  "description": "Organize tabs with custom folders + keep Chrome features",
  
  "permissions": [
    "storage",
    "management",
    "topSites",
    "history"
  ],
  
  "chrome_url_overrides": {
    "newtab": "src/newtab/index.html"
  },
  
  "background": {
    "service_worker": "src/background/service-worker.js"
  },
  
  "action": {
    "default_icon": "icons/icon-48.png",
    "default_title": "Tab Organizer"
  },
  
  "icons": {
    "16": "icons/icon-16.png",
    "48": "icons/icon-48.png",
    "128": "icons/icon-128.png"
  }
}
```

---

## Component Addition: Chrome Widgets

### ExtensionsGrid.jsx
```javascript
// Shows grid of installed extensions
// Fetches from chrome.management API
// User can pin/unpin favorites
```

### MostVisitedWidget.jsx
```javascript
// Shows most visited sites with favicons
// From chrome.topSites API
```

### RecentHistoryWidget.jsx
```javascript
// Shows recent browsing history
// From chrome.history API
// Scrollable, with date grouping
```

### SearchWidget.jsx
```javascript
// Google-style search bar
// Integrates with Chrome's search engine settings
// Supports voice search, paste
```

---

## File Structure (Updated for Hybrid)

```
chrome-tab-organizer/
├── src/
│   ├── background/
│   │   └── service-worker.js
│   ├── newtab/
│   │   ├── index.html
│   │   ├── index.js
│   │   └── App.jsx
│   ├── components/
│   │   ├── Sidebar.jsx
│   │   ├── SearchBar.jsx
│   │   ├── SettingsModal.jsx
│   │   ├── ShortcutCard.jsx
│   │   ├── FolderButton.jsx
│   │   │
│   │   ├── Chrome Widgets/
│   │   │   ├── ExtensionsGrid.jsx      [NEW]
│   │   │   ├── MostVisitedWidget.jsx   [NEW]
│   │   │   ├── RecentHistoryWidget.jsx [NEW]
│   │   │   └── SearchWidget.jsx        [NEW]
│   │   │
│   │   └── DefaultView.jsx             [NEW - Shows Chrome features]
│   │
│   ├── services/
│   │   ├── chrome-management.js        [NEW - Extensions API]
│   │   ├── chrome-topsites.js          [NEW - Top sites API]
│   │   ├── chrome-history.js           [NEW - History API]
│   │   └── favicon-utils.js
│   ├── storage/
│   │   ├── db.js
│   │   ├── folders.js
│   │   └── shortcuts.js
│   └── styles/
│       ├── global.css
│       ├── layout.css
│       └── chrome-widgets.css
├── public/
│   └── manifest.json
└── README.md
```

---

## User Journey (Hybrid)

### First Time
1. Install extension
2. Open new tab → See sidebar + Chrome features together
3. Sidebar shows "No folders yet" with option to create
4. Main area shows Chrome's extensions, history, suggestions (familiar)
5. User creates folders and adds shortcuts to sidebar

### Daily Use (Default)
1. Open new tab
2. See sidebar with folders + Chrome features on right
3. If searching for something quick → Use Chrome extensions/history/search
4. If using frequently used tool → Click folder in sidebar, select shortcut

### Power User
1. Organizes folders by workflow
2. Keeps sidebar expanded for quick access
3. Hides Chrome widgets in settings (settings toggle)
4. Uses keyboard shortcuts to navigate

### Option to Revert
1. Go to settings
2. Toggle "Use Classic Chrome New Tab"
3. Back to original Chrome new tab
4. Can re-enable organizer anytime

---

## Benefits of Hybrid Approach

✅ **You keep all Chrome features**: Extensions, AI, suggestions, history, personalization
✅ **You get organized shortcuts**: Custom folders for your tools
✅ **No sacrifice**: Sidebar doesn't hide Chrome features
✅ **Flexible**: Toggle settings to customize what you see
✅ **Safe fallback**: Can always revert to Classic Chrome
✅ **Better use of space**: Sidebar (220px) + Chrome features (rest of width)
✅ **Familiar interface**: Chrome users recognize the layout

---

## Next Steps

1. **Update ARCHITECTURE.md** to include Chrome APIs integration
2. **Update DEVELOPER.md** with Chrome service patterns
3. **Design the hybrid layout** in Claude Design
4. **Build Phase 1**: Scaffold + Chrome API integration
5. **Build Phase 2**: Hybrid UI layout (sidebar + widgets)
6. **Build Phase 3**: Settings panel with toggles
