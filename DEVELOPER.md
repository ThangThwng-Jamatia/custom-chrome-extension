# DEVELOPER.md - Quick Reference for Claude Code

## Quick Links
- **Architecture**: See `ARCHITECTURE.md` for system design
- **Session Context**: See `CLAUDE.md` for decisions and blockers
- **Progress**: See `PROGRESS.md` for what's done and what's next

---

## File Structure Quick Reference

```
chrome-tab-organizer/
├── src/
│   ├── background/
│   │   └── service-worker.js       ← Chrome background script (v3)
│   ├── content/
│   │   └── content.js              ← Content script (if needed)
│   ├── newtab/
│   │   ├── index.html              ← Entry HTML
│   │   ├── index.js                ← React root mount
│   │   └── App.jsx                 ← Main component
│   ├── components/
│   │   ├── Sidebar.jsx
│   │   ├── SearchBar.jsx
│   │   ├── ShortcutGrid.jsx
│   │   ├── ShortcutCard.jsx
│   │   ├── SettingsModal.jsx
│   │   └── FaviconLoader.jsx
│   ├── storage/
│   │   ├── db.js                   ← IndexedDB init
│   │   ├── folders.js              ← Folder CRUD
│   │   └── shortcuts.js            ← Shortcut CRUD
│   ├── utils/
│   │   ├── constants.js            ← Colors, sizes
│   │   ├── helpers.js              ← Utility functions
│   │   └── favicon-utils.js        ← Favicon extraction
│   └── styles/
│       ├── global.css
│       ├── sidebar.css
│       ├── shortcuts.css
│       └── animations.css
├── public/
│   ├── manifest.json               ← Chrome extension config
│   └── icons/                      ← 16, 48, 128px icons
├── webpack.config.js
├── package.json
└── README.md
```

## Common Commands

```bash
# Install dependencies
npm install

# Start dev server (with hot reload if using Vite)
npm run dev

# Build for production
npm build

# Load unpacked extension in Chrome
# 1. Open chrome://extensions
# 2. Enable "Developer mode" (top right)
# 3. Click "Load unpacked"
# 4. Select the `chrome-tab-organizer` folder
```

---

## IndexedDB Pattern

### Initialize DB
```javascript
// src/storage/db.js
export function initDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('TabOrganizerDB', 1);
    
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('folders')) {
        db.createObjectStore('folders', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('shortcuts')) {
        db.createObjectStore('shortcuts', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('faviconCache')) {
        db.createObjectStore('faviconCache', { keyPath: 'domain' });
      }
    };
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
```

### Add/Update Record
```javascript
export function addFolder(folder) {
  return new Promise((resolve, reject) => {
    const db = await initDB();
    const tx = db.transaction('folders', 'readwrite');
    const store = tx.objectStore('folders');
    const request = store.put(folder); // put = add or update
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
```

### Query Records
```javascript
export function getAllFolders() {
  return new Promise((resolve, reject) => {
    const db = await initDB();
    const tx = db.transaction('folders', 'readonly');
    const store = tx.objectStore('folders');
    const request = store.getAll();
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
```

---

## React Component Pattern

### Functional Component with Hooks
```javascript
// src/components/Sidebar.jsx
import React, { useState, useEffect } from 'react';
import { getAllFolders } from '../storage/folders';

export default function Sidebar({ selectedFolderId, onSelectFolder, isCollapsed, onToggle }) {
  const [folders, setFolders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAllFolders().then(folders => {
      setFolders(folders);
      setLoading(false);
    });
  }, []);

  return (
    <aside className={`sidebar ${isCollapsed ? 'collapsed' : ''}`}>
      <button className="toggle-btn" onClick={onToggle}>
        ☰
      </button>
      {loading ? (
        <p>Loading folders...</p>
      ) : (
        folders.map(folder => (
          <button
            key={folder.id}
            className={`folder-btn ${selectedFolderId === folder.id ? 'active' : ''}`}
            onClick={() => onSelectFolder(folder.id)}
          >
            <span className="icon">{folder.icon}</span>
            {!isCollapsed && <span className="name">{folder.name}</span>}
          </button>
        ))
      )}
    </aside>
  );
}
```

---

## Color Palette Constants

```javascript
// src/utils/constants.js
export const COLORS = {
  background: '#1a1a1a',
  sidebar: '#252525',
  card: '#2f2f2f',
  text: '#ffffff',
  textSecondary: '#b0b0b0',
  accent: '#3b82f6',
  border: '#3a3a3a',
  hover: '#353535',
};

export const BREAKPOINTS = {
  mobile: 640,
  tablet: 768,
  desktop: 1024,
};

export const DEFAULT_FOLDERS = [
  { id: 'prod', name: 'Productivity', icon: 'ti-briefcase', order: 0 },
  { id: 'code', name: 'Coding Tools', icon: 'ti-code', order: 1 },
  { id: 'content', name: 'Content Creation', icon: 'ti-camera', order: 2 },
  { id: 'sales', name: 'Sales/Marketing', icon: 'ti-trending-up', order: 3 },
  { id: 'finance', name: 'Finance', icon: 'ti-wallet', order: 4 },
  { id: 'learn', name: 'Learning', icon: 'ti-book', order: 5 },
];
```

---

## Favicon Fetching Pattern

```javascript
// src/utils/favicon-utils.js
export async function getFavicon(url) {
  try {
    const domain = new URL(url).hostname;
    
    // Try icon.horse API
    const faviconUrl = `https://icon.horse/icon/${domain}`;
    const response = await fetch(faviconUrl);
    
    if (response.ok) {
      return faviconUrl;
    }
  } catch (error) {
    console.error(`Failed to fetch favicon for ${url}:`, error);
  }
  
  // Fallback: return null, let component render initials
  return null;
}

export function getInitials(name) {
  return name
    .split(' ')
    .map(word => word[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export function getColorForInitials(name) {
  const colors = ['#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981'];
  const index = name.charCodeAt(0) % colors.length;
  return colors[index];
}
```

---

## CSS Pattern (Dark Theme)

```css
/* src/styles/global.css */
:root {
  --bg-primary: #1a1a1a;
  --bg-sidebar: #252525;
  --bg-card: #2f2f2f;
  --text-primary: #ffffff;
  --text-secondary: #b0b0b0;
  --accent: #3b82f6;
  --border: #3a3a3a;
  --hover: #353535;
}

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  background-color: var(--bg-primary);
  color: var(--text-primary);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  font-size: 14px;
  line-height: 1.5;
}

.card {
  background: var(--bg-card);
  border: 0.5px solid var(--border);
  border-radius: 8px;
  padding: 1rem;
}

.card:hover {
  background: var(--hover);
  transition: background 200ms ease-out;
}
```

---

## Manifest v3 Template

```json
// public/manifest.json
{
  "manifest_version": 3,
  "name": "Tab Organizer",
  "version": "1.0.0",
  "description": "Organize your browser tabs with custom folders and shortcuts",
  "permissions": ["storage"],
  "action": {
    "default_icon": "icons/icon-48.png",
    "default_title": "Tab Organizer"
  },
  "chrome_url_overrides": {
    "newtab": "src/newtab/index.html"
  },
  "background": {
    "service_worker": "src/background/service-worker.js"
  },
  "icons": {
    "16": "icons/icon-16.png",
    "48": "icons/icon-48.png",
    "128": "icons/icon-128.png"
  }
}
```

---

## Common Patterns

### State Management with useReducer (for complex state)
```javascript
const [state, dispatch] = useReducer(reducer, initialState);

function reducer(state, action) {
  switch (action.type) {
    case 'SELECT_FOLDER':
      return { ...state, selectedFolderId: action.payload };
    case 'UPDATE_SHORTCUTS':
      return { ...state, shortcuts: action.payload };
    default:
      return state;
  }
}
```

### Conditional Rendering
```javascript
{isLoading ? <Spinner /> : <Content />}
{error ? <ErrorMessage error={error} /> : null}
{shortcuts.length > 0 ? <Grid /> : <EmptyState />}
```

### Event Handling
```javascript
function handleClick(e) {
  e.preventDefault();
  // handle click
}

function handleSearch(e) {
  const query = e.target.value;
  filterShortcuts(query);
}
```

---

## Debugging Tips

### Check IndexedDB in Chrome DevTools
1. Open DevTools (F12)
2. Go to "Application" tab
3. Expand "IndexedDB" → "TabOrganizerDB"
4. View stores and data

### Check Service Worker Logs
1. Go to chrome://extensions
2. Find "Tab Organizer"
3. Click "Inspect views: service worker"
4. View console logs

### Reload Extension During Dev
1. After making changes, go to chrome://extensions
2. Click the reload icon next to "Tab Organizer"
3. Open new tab to see changes

---

## Code Review Checklist (Before Committing)

- [ ] Code follows naming conventions (camelCase for JS, kebab-case for CSS)
- [ ] Components are properly exported/imported
- [ ] No console.log() left in production code (use only for debugging)
- [ ] All async operations have error handling
- [ ] IndexedDB operations wrapped in try-catch
- [ ] CSS uses CSS variables from `--bg-`, `--text-`, `--accent`
- [ ] Responsive layout tested (mobile, tablet, desktop)
- [ ] No hardcoded colors (always use CSS variables)
- [ ] Functions have clear, single responsibility
- [ ] React hooks follow dependency rules (useEffect, useMemo)

---

## Git Commit Message Format

```
feat: Add sidebar folder navigation
fix: Resolve favicon loading timeout
refactor: Move favicon utils to separate file
docs: Update README with installation steps
```

---

## Resources

- Chrome Manifest v3: https://developer.chrome.com/docs/extensions/mv3/
- IndexedDB MDN: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API
- React Hooks: https://react.dev/reference/react
- Webpack: https://webpack.js.org/
