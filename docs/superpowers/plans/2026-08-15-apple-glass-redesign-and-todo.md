# Apple-Style Liquid Glass Redesign + To-Do List Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the extension's dark glassmorphic theme with an Apple-style white liquid glass theme, and add a persistent to-do list feature reachable as its own sidebar tab.

**Architecture:** Token-driven CSS rewrite (single source of truth in `global.css`, consumed by per-component stylesheets) plus one new self-contained feature slice (`db` functions + `TodoTab` component) wired into the existing `activeTab` state machine in `App.jsx`. No changes to the folders/shortcuts data model or Chrome API usage.

**Tech Stack:** React 18 (function components + hooks), vanilla CSS (custom properties, `backdrop-filter`), IndexedDB (native API, promise-wrapped), Webpack 5, Jest + `fake-indexeddb` for DB-layer unit tests.

## Global Constraints

- Full theme replacement — no dark/light toggle, no dark-mode CSS branch.
- Single running to-do list only — no multiple lists, due dates, priorities, or subtasks.
- No cloud sync for anything.
- No changes to favicon fetching, Chrome API usage (`chrome.tabs.create`), or the existing `folders`/`shortcuts`/`pinnedShortcuts` IndexedDB stores or their exported functions.
- To-do feature reachable via a dedicated sidebar nav item (its own tab), not an embedded always-visible panel.
- Sidebar becomes always-rendered across all tabs (currently gated to `activeTab === 'folders'`).
- Preserve existing behavior: search bar stays folder-scoped; hamburger/search/settings toolbar visibility logic keyed off `activeTab === 'folders'` is unchanged.
- Font stack: `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Inter", "Segoe UI", sans-serif`, with Inter loaded as the web fallback (drop the Outfit Google Fonts import).
- Spring/liquid easing curve `cubic-bezier(0.34, 1.56, 0.64, 1)` used consistently for hover/press/expand/collapse transitions.

---

## File Structure

**New files:**
- `src/components/TodoTab.jsx` — to-do list UI (add/check/delete/reorder/clear-completed)
- `src/styles/TodoTab.css` — to-do list styling
- `src/db/index.test.js` — unit tests for the new todo DB functions
- `jest.config.js` — Jest config (jsdom environment)

**Modified files:**
- `src/db/index.js` — add `todos` store (DB version bump 2→3) + CRUD functions
- `src/styles/global.css` — full token rewrite, ambient glow blobs, font stack, `.glass-panel` utility
- `src/styles/App.css` — app shell, toolbar, tab-nav, FAB, edit-modal restyle
- `src/styles/Sidebar.css` — glass sidebar, pill nav, nav-section restyle
- `src/styles/SearchBar.css`, `src/styles/ShortcutGrid.css`, `src/styles/ShortcutCard.css` — glass card restyle
- `src/styles/HomeTab.css` — hero + pinned grid restyle
- `src/styles/SettingsModal.css`, `src/styles/EditModal.css` — glass modal restyle
- `src/components/Sidebar.jsx` — add top nav section (Home / Folders / To-Do), always render
- `src/App.jsx` — always render sidebar, add `'todo'` branch rendering `<TodoTab />`
- `package.json` — add `fake-indexeddb`, `jest-environment-jsdom` devDependencies, fix `test` script

**Untouched:** `src/db/index.js`'s existing folder/shortcut/pinned exports, `src/components/HomeTab.jsx` (JS logic), `src/components/ShortcutCard.jsx`, `src/components/ShortcutGrid.jsx`, `src/components/SearchBar.jsx`, `src/components/SettingsModal.jsx` (JS logic), `public/manifest.json`, `webpack.config.js`.

---

## Task 1: Test infrastructure (Jest + fake-indexeddb)

**Files:**
- Create: `jest.config.js`
- Modify: `package.json`

**Interfaces:**
- Produces: a working `npm test` command that runs jsdom-environment Jest tests with `fake-indexeddb` auto-installed as the global `indexedDB`.

- [ ] **Step 1: Install dependencies**

```bash
npm install --save-dev fake-indexeddb jest-environment-jsdom
```

- [ ] **Step 2: Create Jest config**

Create `jest.config.js`:

```js
module.exports = {
  testEnvironment: 'jsdom',
  setupFiles: ['fake-indexeddb/auto'],
  testPathIgnorePatterns: ['/node_modules/', '/dist/']
};
```

- [ ] **Step 3: Fix the test script in package.json**

In `package.json`, the `"test"` script already reads `"jest"` — confirm it stays as-is (no change needed; `jest.config.js` is picked up automatically). Verify by running:

```bash
npx jest --showConfig | grep testEnvironment
```

Expected: output includes `"testEnvironment": "jsdom"`.

- [ ] **Step 4: Write a throwaway smoke test to confirm fake-indexeddb works**

Create a temporary file `src/db/smoke.test.js`:

```js
test('indexedDB global is available', () => {
  expect(typeof indexedDB).toBe('object');
  expect(typeof indexedDB.open).toBe('function');
});
```

- [ ] **Step 5: Run it**

Run: `npx jest src/db/smoke.test.js`
Expected: PASS (1 test).

- [ ] **Step 6: Delete the smoke test**

```bash
rm src/db/smoke.test.js
```

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json jest.config.js
git commit -m "test: add jest + fake-indexeddb infrastructure"
```

---

## Task 2: Todo store — DB layer

**Files:**
- Modify: `src/db/index.js`
- Create: `src/db/index.test.js`

**Interfaces:**
- Consumes: existing `getDB()` internal helper, existing `DB_NAME`/`DB_VERSION` pattern in `src/db/index.js`.
- Produces (used by Task 4 — `TodoTab.jsx`):
  - `getTodos(): Promise<Array<{id: string, text: string, completed: boolean, order: number, createdAt: string}>>` — sorted by `order` ascending
  - `addTodo(todo: {id?: string, text: string, completed?: boolean, order: number}): Promise<string>` — returns the id
  - `updateTodo(id: string, updates: Partial<{text: string, completed: boolean, order: number}>): Promise<string>`
  - `deleteTodo(id: string): Promise<void>`
  - `deleteCompletedTodos(): Promise<void>`

- [ ] **Step 1: Write failing tests**

Create `src/db/index.test.js`:

```js
import { initDB, addTodo, getTodos, updateTodo, deleteTodo, deleteCompletedTodos } from './index';

beforeEach(async () => {
  indexedDB = new IDBFactory();
  await initDB();
});

test('addTodo then getTodos returns the todo sorted by order', async () => {
  await addTodo({ id: 'a', text: 'Buy milk', completed: false, order: 1 });
  await addTodo({ id: 'b', text: 'Walk dog', completed: false, order: 0 });

  const todos = await getTodos();

  expect(todos.map(t => t.id)).toEqual(['b', 'a']);
  expect(todos[0]).toMatchObject({ text: 'Walk dog', completed: false, order: 0 });
});

test('addTodo without id generates one and sets createdAt', async () => {
  const id = await addTodo({ text: 'No id given', order: 0 });
  const todos = await getTodos();

  expect(id).toBeTruthy();
  expect(todos[0].id).toBe(id);
  expect(todos[0].createdAt).toBeTruthy();
});

test('updateTodo toggles completed', async () => {
  const id = await addTodo({ text: 'Toggle me', order: 0 });

  await updateTodo(id, { completed: true });
  const [todo] = await getTodos();

  expect(todo.completed).toBe(true);
});

test('deleteTodo removes the record', async () => {
  const id = await addTodo({ text: 'Delete me', order: 0 });

  await deleteTodo(id);
  const todos = await getTodos();

  expect(todos).toHaveLength(0);
});

test('deleteCompletedTodos removes only completed records', async () => {
  await addTodo({ id: 'done', text: 'Done', completed: true, order: 0 });
  await addTodo({ id: 'pending', text: 'Pending', completed: false, order: 1 });

  await deleteCompletedTodos();
  const todos = await getTodos();

  expect(todos.map(t => t.id)).toEqual(['pending']);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx jest src/db/index.test.js`
Expected: FAIL — `addTodo is not a function` (or similar import errors), since none of these exports exist yet.

- [ ] **Step 3: Add the todos store and bump DB version**

In `src/db/index.js`, modify the top constants and `initDB`:

```js
const DB_NAME = 'CustomChromeTab';
const DB_VERSION = 3;
const FOLDERS_STORE = 'folders';
const SHORTCUTS_STORE = 'shortcuts';
const FAVICONS_STORE = 'favicons';
const PINNED_STORE = 'pinnedShortcuts';
const TODOS_STORE = 'todos';
```

In the `onupgradeneeded` handler, after the existing `PINNED_STORE` block, add:

```js
      // Create todos store
      if (!database.objectStoreNames.contains(TODOS_STORE)) {
        const todoStore = database.createObjectStore(TODOS_STORE, { keyPath: 'id' });
        todoStore.createIndex('order', 'order', { unique: false });
      }
```

- [ ] **Step 4: Add the CRUD functions**

At the end of `src/db/index.js`, after the `deletePinnedShortcut` function, add:

```js
// --- Todos ---

export async function getTodos() {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([TODOS_STORE], 'readonly');
    const store = transaction.objectStore(TODOS_STORE);
    const request = store.getAll();
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const sorted = (request.result || []).sort((a, b) => a.order - b.order);
      resolve(sorted);
    };
  });
}

export async function addTodo(todo) {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([TODOS_STORE], 'readwrite');
    const store = transaction.objectStore(TODOS_STORE);
    const record = {
      completed: false,
      createdAt: new Date().toISOString(),
      ...todo,
      id: todo.id || Date.now().toString()
    };
    const request = store.put(record);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

export async function updateTodo(id, updates) {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([TODOS_STORE], 'readwrite');
    const store = transaction.objectStore(TODOS_STORE);
    const getRequest = store.get(id);
    getRequest.onsuccess = () => {
      const record = getRequest.result;
      const updateRequest = store.put({ ...record, ...updates });
      updateRequest.onerror = () => reject(updateRequest.error);
      updateRequest.onsuccess = () => resolve(updateRequest.result);
    };
    getRequest.onerror = () => reject(getRequest.error);
  });
}

export async function deleteTodo(id) {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([TODOS_STORE], 'readwrite');
    const store = transaction.objectStore(TODOS_STORE);
    const request = store.delete(id);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
}

export async function deleteCompletedTodos() {
  const database = await getDB();
  const todos = await getTodos();
  const completedIds = todos.filter(t => t.completed).map(t => t.id);
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([TODOS_STORE], 'readwrite');
    const store = transaction.objectStore(TODOS_STORE);
    completedIds.forEach(id => store.delete(id));
    transaction.onerror = () => reject(transaction.error);
    transaction.oncomplete = () => resolve();
  });
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx jest src/db/index.test.js`
Expected: PASS (5 tests).

- [ ] **Step 6: Commit**

```bash
git add src/db/index.js src/db/index.test.js
git commit -m "feat: add todos store and CRUD functions to db layer"
```

---

## Task 3: Global design tokens and ambient glow shell

**Files:**
- Modify: `src/styles/global.css`

**Interfaces:**
- Produces (CSS custom properties consumed by every task below):
  `--bg-base`, `--glass-surface`, `--glass-surface-2`, `--border`, `--border-hover`,
  `--text-primary`, `--text-secondary`, `--text-tertiary`, `--accent`, `--accent-hover`,
  `--accent-gradient`, `--shadow-sm`, `--shadow-md`, `--shadow-lg`,
  `--radius-sm`, `--radius-md`, `--radius-lg`, `--radius-xl`, `--ease-liquid`.
- Produces: `.glass-panel` utility class, `.bg-blobs` ambient background markup contract
  (two `div.bg-blob` elements expected in `index.html` or rendered by `App.jsx` — this
  task only defines the CSS; Task 5 adds the markup).

This task is CSS-only. There is no automated test for visual tokens — verification is
build + visual inspection (Task 9 covers full visual verification after all components
are restyled; this task's own verification is "it builds without CSS errors").

- [ ] **Step 1: Replace `src/styles/global.css` in full**

```css
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap');

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html, body, #root {
  width: 100%;
  height: 100%;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', 'Inter', 'Segoe UI', sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  background: var(--bg-base);
  color: var(--text-primary);
  overflow: hidden;
  position: relative;
}

/* Scrollbar */
::-webkit-scrollbar { width: 6px; height: 6px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.12); border-radius: 10px; }
::-webkit-scrollbar-thumb:hover { background: rgba(0,0,0,0.2); }

/* Design tokens */
:root {
  --bg-base:          linear-gradient(160deg, #f5f5f7 0%, #eceef2 100%);
  --glass-surface:    rgba(255,255,255,0.6);
  --glass-surface-2:  rgba(255,255,255,0.75);
  --border:           rgba(0,0,0,0.06);
  --border-hover:     rgba(0,113,227,0.25);
  --text-primary:     #1d1d1f;
  --text-secondary:   #6e6e73;
  --text-tertiary:    #a1a1a6;
  --accent:           #0071e3;
  --accent-hover:     #0077ed;
  --accent-gradient:  linear-gradient(135deg, #0071e3, #5e9eff);
  --shadow-sm:        0 2px 10px rgba(0,0,0,0.05);
  --shadow-md:        0 8px 30px rgba(0,0,0,0.08);
  --shadow-lg:        0 16px 50px rgba(0,0,0,0.12);
  --radius-sm:        10px;
  --radius-md:        14px;
  --radius-lg:        18px;
  --radius-xl:        24px;
  --ease-liquid:      cubic-bezier(0.34, 1.56, 0.64, 1);
}

.glass-panel {
  background: var(--glass-surface);
  backdrop-filter: blur(20px) saturate(180%);
  -webkit-backdrop-filter: blur(20px) saturate(180%);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md);
}

/* Ambient background glow blobs (markup rendered by App.jsx) */
.bg-blobs {
  position: fixed;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  z-index: 0;
}

.bg-blob {
  position: absolute;
  border-radius: 50%;
  filter: blur(80px);
  opacity: 0.35;
  animation: blob-drift 24s ease-in-out infinite alternate;
}

.bg-blob-blue {
  width: 520px;
  height: 520px;
  top: -120px;
  left: -80px;
  background: radial-gradient(circle, #5e9eff 0%, transparent 70%);
}

.bg-blob-purple {
  width: 480px;
  height: 480px;
  bottom: -140px;
  right: -100px;
  background: radial-gradient(circle, #b992f0 0%, transparent 70%);
  animation-delay: -8s;
}

@keyframes blob-drift {
  0%   { transform: translate(0, 0) scale(1); }
  50%  { transform: translate(40px, 30px) scale(1.08); }
  100% { transform: translate(-30px, 20px) scale(0.96); }
}

@media (max-width: 1024px) { body { font-size: 14px; } }
@media (max-width: 640px)  { body { font-size: 13px; } }
```

- [ ] **Step 2: Build to verify no CSS/webpack errors**

Run: `npm run build`
Expected: build succeeds, `dist/bundle.js` and `dist/index.html` produced with no errors.

- [ ] **Step 3: Commit**

```bash
git add src/styles/global.css
git commit -m "feat: replace dark glass tokens with Apple-style white liquid glass tokens"
```

---

## Task 4: Todo list UI component

**Files:**
- Create: `src/components/TodoTab.jsx`
- Create: `src/styles/TodoTab.css`

**Interfaces:**
- Consumes: `getTodos, addTodo, updateTodo, deleteTodo, deleteCompletedTodos` from
  `../db/index` (Task 2). Consumes global tokens from `global.css` (Task 3): `--ease-liquid`,
  `--glass-surface`, `--radius-md`, `--text-secondary`, `--accent`, etc., plus the
  `.glass-panel` utility class.
- Produces: `export default function TodoTab()` — a self-contained component with no
  props, mounted by `App.jsx` (Task 6) as `<TodoTab />`.

- [ ] **Step 1: Create `src/components/TodoTab.jsx`**

```jsx
import React, { useState, useEffect, useRef } from 'react';
import { getTodos, addTodo, updateTodo, deleteTodo, deleteCompletedTodos } from '../db/index';
import '../styles/TodoTab.css';

export default function TodoTab() {
  const [todos, setTodos] = useState([]);
  const [text, setText] = useState('');
  const inputRef = useRef(null);

  const dragIndex = useRef(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);

  useEffect(() => {
    loadTodos();
    inputRef.current?.focus();
  }, []);

  const loadTodos = async () => {
    try { setTodos(await getTodos()); } catch (e) { console.error(e); }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    try {
      await addTodo({ text: trimmed, completed: false, order: todos.length });
      setText('');
      loadTodos();
    } catch (e) { console.error(e); }
  };

  const handleToggle = async (todo) => {
    try {
      await updateTodo(todo.id, { completed: !todo.completed });
      loadTodos();
    } catch (e) { console.error(e); }
  };

  const handleDelete = async (id) => {
    try {
      await deleteTodo(id);
      loadTodos();
    } catch (e) { console.error(e); }
  };

  const handleClearCompleted = async () => {
    try {
      await deleteCompletedTodos();
      loadTodos();
    } catch (e) { console.error(e); }
  };

  // ── Drag handlers ─────────────────────────────────────────────────────────
  const handleDragStart = (e, index) => {
    dragIndex.current = index;
    e.dataTransfer.effectAllowed = 'move';
    setTimeout(() => {
      e.target.closest('.todo-drag-wrapper')?.classList.add('todo-dragging');
    }, 0);
  };

  const handleDragEnd = (e) => {
    e.target.closest('.todo-drag-wrapper')?.classList.remove('todo-dragging');
    setDragOverIndex(null);
    dragIndex.current = null;
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (index !== dragIndex.current) setDragOverIndex(index);
  };

  const handleDrop = async (e, dropIndex) => {
    e.preventDefault();
    const from = dragIndex.current;
    if (from === null || from === dropIndex) { setDragOverIndex(null); return; }

    const reordered = [...todos];
    const [moved] = reordered.splice(from, 1);
    reordered.splice(dropIndex, 0, moved);

    setDragOverIndex(null);
    dragIndex.current = null;

    try {
      await Promise.all(reordered.map((t, i) => updateTodo(t.id, { order: i })));
      loadTodos();
    } catch (e) {
      console.error('Failed to save new todo order:', e);
      loadTodos();
    }
  };

  const remaining = todos.filter(t => !t.completed).length;
  const completedCount = todos.length - remaining;

  return (
    <div className="todo-tab">
      <div className="todo-header">
        <h1>To-Do</h1>
        <span className="todo-count">{remaining} remaining</span>
      </div>

      <form className="todo-add-row glass-panel" onSubmit={handleAdd}>
        <input
          ref={inputRef}
          type="text"
          className="todo-input"
          placeholder="Add a to-do..."
          value={text}
          onChange={e => setText(e.target.value)}
        />
        <button type="submit" className="todo-add-btn" title="Add">+</button>
      </form>

      {todos.length === 0 ? (
        <div className="todo-empty">
          <span>Nothing to do yet</span>
        </div>
      ) : (
        <div className="todo-list">
          {todos.map((todo, index) => (
            <div
              key={todo.id}
              className={`todo-drag-wrapper ${dragOverIndex === index ? 'todo-drag-over' : ''}`}
              draggable
              onDragStart={e => handleDragStart(e, index)}
              onDragEnd={handleDragEnd}
              onDragOver={e => handleDragOver(e, index)}
              onDragLeave={() => setDragOverIndex(null)}
              onDrop={e => handleDrop(e, index)}
            >
              <div className={`todo-row glass-panel ${todo.completed ? 'todo-completed' : ''}`}>
                <button
                  className="todo-checkbox"
                  onClick={() => handleToggle(todo)}
                  aria-label={todo.completed ? 'Mark incomplete' : 'Mark complete'}
                >
                  {todo.completed && (
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </button>
                <span className="todo-text">{todo.text}</span>
                <button className="todo-delete-btn" onClick={() => handleDelete(todo.id)} title="Delete">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {completedCount > 0 && (
        <div className="todo-footer">
          <span>{completedCount} completed</span>
          <button className="todo-clear-btn" onClick={handleClearCompleted}>Clear completed</button>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Create `src/styles/TodoTab.css`**

```css
.todo-tab {
  padding: 32px 40px;
  max-width: 720px;
  margin: 0 auto;
  overflow-y: auto;
  height: 100%;
  position: relative;
  z-index: 1;
}

.todo-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 20px;
}

.todo-header h1 {
  font-size: 28px;
  font-weight: 700;
  color: var(--text-primary);
  letter-spacing: -0.02em;
}

.todo-count {
  font-size: 14px;
  color: var(--text-secondary);
}

.todo-add-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  margin-bottom: 20px;
}

.todo-input {
  flex: 1;
  border: none;
  background: transparent;
  outline: none;
  font-size: 15px;
  font-family: inherit;
  color: var(--text-primary);
}

.todo-input::placeholder {
  color: var(--text-tertiary);
}

.todo-add-btn {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: none;
  background: var(--accent-gradient);
  color: #fff;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.25s var(--ease-liquid), box-shadow 0.25s ease;
}

.todo-add-btn:hover {
  transform: scale(1.08);
  box-shadow: 0 4px 16px rgba(0,113,227,0.35);
}

.todo-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.todo-drag-wrapper {
  transition: opacity 0.2s ease;
}

.todo-dragging {
  opacity: 0.4;
}

.todo-drag-over {
  outline: 2px dashed var(--border-hover);
  border-radius: var(--radius-md);
}

.todo-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  cursor: grab;
  transition: transform 0.25s var(--ease-liquid), box-shadow 0.25s ease;
}

.todo-row:hover {
  transform: translateY(-1px);
  box-shadow: var(--shadow-lg);
}

.todo-checkbox {
  width: 22px;
  height: 22px;
  min-width: 22px;
  border-radius: 50%;
  border: 2px solid var(--border-hover);
  background: rgba(255,255,255,0.4);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  transition: background 0.3s var(--ease-liquid), border-color 0.3s var(--ease-liquid), transform 0.3s var(--ease-liquid);
}

.todo-checkbox:hover {
  transform: scale(1.1);
}

.todo-completed .todo-checkbox {
  background: var(--accent-gradient);
  border-color: transparent;
}

.todo-text {
  flex: 1;
  font-size: 15px;
  color: var(--text-primary);
  transition: color 0.3s ease, opacity 0.3s ease;
}

.todo-completed .todo-text {
  color: var(--text-tertiary);
  text-decoration: line-through;
  opacity: 0.7;
}

.todo-delete-btn {
  width: 26px;
  height: 26px;
  border: none;
  background: transparent;
  color: var(--text-tertiary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  opacity: 0;
  transition: opacity 0.2s ease, background 0.2s ease, color 0.2s ease;
}

.todo-row:hover .todo-delete-btn {
  opacity: 1;
}

.todo-delete-btn:hover {
  background: rgba(255,59,48,0.1);
  color: #ff3b30;
}

.todo-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 200px;
  color: var(--text-tertiary);
  font-size: 15px;
}

.todo-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 16px;
  padding: 8px 4px;
  font-size: 13px;
  color: var(--text-secondary);
}

.todo-clear-btn {
  border: none;
  background: transparent;
  color: var(--accent);
  font-size: 13px;
  cursor: pointer;
}

.todo-clear-btn:hover {
  text-decoration: underline;
}
```

- [ ] **Step 3: Build to verify no errors**

Run: `npm run build`
Expected: build succeeds (note: `TodoTab` isn't imported anywhere yet, so this only
verifies the files themselves are syntactically valid — Task 6 wires it in).

- [ ] **Step 4: Commit**

```bash
git add src/components/TodoTab.jsx src/styles/TodoTab.css
git commit -m "feat: add TodoTab component"
```

---

## Task 5: App shell restyle (App.css) + ambient blob markup

**Files:**
- Modify: `src/styles/App.css`
- Modify: `src/App.jsx`

**Interfaces:**
- Consumes: tokens from Task 3 (`--glass-surface`, `--ease-liquid`, `--radius-*`, `--shadow-*`, `--accent-gradient`, `.glass-panel`).
- Produces: `.bg-blobs` markup present in the DOM (two `.bg-blob` children), rendered
  once at the top of `App`'s returned JSX, so it sits behind all content (`z-index: 0`)
  per Task 3's CSS.

- [ ] **Step 1: Read current `src/styles/App.css` for the full list of classes in use**

Run: `grep -oE '\.[a-zA-Z][a-zA-Z0-9_-]*' src/styles/App.css | sort -u`

Use this list to ensure every class below is covered by the new stylesheet (don't drop
any class the JSX still references).

- [ ] **Step 2: Replace `src/styles/App.css`**

```css
.app-container {
  display: flex;
  width: 100%;
  height: 100vh;
  position: relative;
  z-index: 1;
}

.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  height: 100vh;
  position: relative;
  z-index: 1;
}

.main-toolbar {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px 28px;
  flex-shrink: 0;
}

.hamburger-btn,
.settings-icon-btn {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 1px solid var(--border);
  background: var(--glass-surface);
  backdrop-filter: blur(16px);
  color: var(--text-secondary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.25s var(--ease-liquid), box-shadow 0.25s ease, color 0.2s ease;
}

.hamburger-btn:hover,
.settings-icon-btn:hover {
  transform: scale(1.06);
  box-shadow: var(--shadow-sm);
  color: var(--text-primary);
}

.tab-nav {
  display: flex;
  gap: 4px;
  padding: 4px;
  border-radius: 999px;
  background: var(--glass-surface);
  backdrop-filter: blur(16px);
  border: 1px solid var(--border);
}

.tab-btn {
  padding: 8px 18px;
  border: none;
  background: transparent;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-secondary);
  cursor: pointer;
  transition: background 0.3s var(--ease-liquid), color 0.2s ease, box-shadow 0.3s ease;
}

.tab-btn:hover {
  color: var(--text-primary);
}

.tab-btn.active {
  background: var(--accent-gradient);
  color: #fff;
  box-shadow: 0 4px 14px rgba(0,113,227,0.3);
}

.main-body {
  flex: 1;
  overflow-y: auto;
  padding: 8px 40px 40px;
  position: relative;
}

.folder-header {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 24px;
}

.folder-header h1 {
  font-size: 26px;
  font-weight: 700;
  color: var(--text-primary);
  letter-spacing: -0.02em;
}

.shortcut-count {
  font-size: 13px;
  color: var(--text-secondary);
}

.fab-add {
  position: fixed;
  bottom: 32px;
  right: 32px;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  border: none;
  background: var(--accent-gradient);
  color: #fff;
  font-size: 28px;
  line-height: 1;
  cursor: pointer;
  box-shadow: var(--shadow-lg);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.3s var(--ease-liquid), box-shadow 0.3s ease;
  z-index: 5;
}

.fab-add:hover {
  transform: scale(1.08) rotate(90deg);
  box-shadow: 0 20px 50px rgba(0,113,227,0.35);
}

.loading-screen {
  width: 100%;
  height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
  font-size: 15px;
  background: var(--bg-base);
}
```

- [ ] **Step 3: Add ambient blob markup to `src/App.jsx`**

In `src/App.jsx`, find the `return (` for the loading screen and the main return. Modify
the main return's opening to include the blobs as the first child of `.app-container`:

```jsx
  return (
    <div className="app-container">
      <div className="bg-blobs">
        <div className="bg-blob bg-blob-blue" />
        <div className="bg-blob bg-blob-purple" />
      </div>

      {/* Sidebar — only visible on folders tab */}
      {showSidebar && (
```

(This is a pure JSX insertion — the `{showSidebar && (` line and everything after it is
unchanged in this task; Task 6 changes the sidebar-gating logic itself.)

- [ ] **Step 4: Build and visually verify**

Run: `npm run build`, then load `dist/` as an unpacked extension in Chrome
(`chrome://extensions` → Developer mode → Load unpacked → select `dist/`), open a new
tab.

Expected: light background with two soft blurred color blobs visible, toolbar and tab
pills rendered as frosted glass, no console errors.

- [ ] **Step 5: Commit**

```bash
git add src/styles/App.css src/App.jsx
git commit -m "feat: restyle app shell to liquid glass, add ambient background blobs"
```

---

## Task 6: Sidebar restyle + always-on navigation (Home / Folders / To-Do)

**Files:**
- Modify: `src/components/Sidebar.jsx`
- Modify: `src/styles/Sidebar.css`
- Modify: `src/App.jsx`

**Interfaces:**
- Consumes: `TodoTab` from Task 4 (`../components/TodoTab`), tokens from Task 3.
- Produces: `Sidebar` now accepts two new props — `activeTab: string` and
  `onSelectTab: (tab: string) => void` — used by `App.jsx` to drive top-level
  navigation, in addition to its existing `folders`, `selectedFolderId`,
  `onSelectFolder`, `isOpen`, `onToggle`, `onSettings` props.

- [ ] **Step 1: Modify `src/components/Sidebar.jsx`**

Replace the whole file:

```jsx
import React from 'react';
import '../styles/Sidebar.css';

const NAV_ITEMS = [
  {
    id: 'home',
    label: 'Home',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
        <path d="M9 22V12h6v10" />
      </svg>
    )
  },
  {
    id: 'folders',
    label: 'Folders',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
      </svg>
    )
  },
  {
    id: 'todo',
    label: 'To-Do',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 11l3 3L22 4" />
        <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
      </svg>
    )
  }
];

export default function Sidebar({
  folders,
  selectedFolderId,
  onSelectFolder,
  isOpen,
  onToggle,
  onSettings,
  activeTab,
  onSelectTab
}) {
  return (
    <aside className={`sidebar ${isOpen ? '' : 'collapsed'}`}>
      <div className="sidebar-header">
        <h3>Custom Chrome</h3>
        <button className="sidebar-toggle" onClick={onToggle} title="Toggle sidebar">
          <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor">
            <path d="M3 5a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM3 10a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM3 15a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" />
          </svg>
        </button>
      </div>

      <nav className="sidebar-nav">
        {NAV_ITEMS.map(item => (
          <button
            key={item.id}
            className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
            onClick={() => onSelectTab(item.id)}
          >
            <span className="nav-icon">{item.icon}</span>
            <span className="nav-label">{item.label}</span>
          </button>
        ))}
      </nav>

      {activeTab === 'folders' && (
        <nav className="folder-list">
          {folders.map(folder => (
            <button
              key={folder.id}
              className={`folder-btn ${selectedFolderId === folder.id ? 'active' : ''}`}
              onClick={() => onSelectFolder(folder.id)}
              style={{ '--folder-color': folder.color }}
            >
              <span className="folder-dot" style={{ background: folder.color }} />
              <span className="folder-name">{folder.name}</span>
            </button>
          ))}
        </nav>
      )}

      <div className="sidebar-footer">
        <button className="settings-btn" onClick={onSettings} title="Settings">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
          </svg>
          Settings
        </button>
      </div>
    </aside>
  );
}
```

- [ ] **Step 2: Replace `src/styles/Sidebar.css`**

```css
.sidebar {
  width: 240px;
  flex-shrink: 0;
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--glass-surface);
  backdrop-filter: blur(24px) saturate(180%);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  border-right: 1px solid var(--border);
  transition: width 0.35s var(--ease-liquid), padding 0.35s var(--ease-liquid);
  overflow: hidden;
  position: relative;
  z-index: 2;
}

.sidebar.collapsed {
  width: 0;
  border-right: none;
}

.sidebar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 18px 12px;
  flex-shrink: 0;
}

.sidebar-header h3 {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
}

.sidebar-toggle {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s ease, color 0.2s ease;
}

.sidebar-toggle:hover {
  background: rgba(0,0,0,0.05);
  color: var(--text-primary);
}

.sidebar-nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 4px 12px;
  flex-shrink: 0;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border: none;
  background: transparent;
  border-radius: var(--radius-sm);
  font-size: 14px;
  font-weight: 500;
  color: var(--text-secondary);
  cursor: pointer;
  white-space: nowrap;
  text-align: left;
  transition: background 0.3s var(--ease-liquid), color 0.2s ease, box-shadow 0.3s ease;
}

.nav-item:hover {
  background: rgba(0,0,0,0.04);
  color: var(--text-primary);
}

.nav-item.active {
  background: var(--accent-gradient);
  color: #fff;
  box-shadow: 0 4px 14px rgba(0,113,227,0.28);
}

.nav-icon {
  display: flex;
  align-items: center;
  justify-content: center;
}

.folder-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px 12px 8px;
  overflow-y: auto;
  flex: 1;
  margin-top: 4px;
  border-top: 1px solid var(--border);
}

.folder-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border: none;
  background: transparent;
  border-radius: var(--radius-sm);
  font-size: 13.5px;
  color: var(--text-secondary);
  cursor: pointer;
  white-space: nowrap;
  text-align: left;
  transition: background 0.25s var(--ease-liquid), color 0.2s ease;
}

.folder-btn:hover {
  background: rgba(0,0,0,0.04);
  color: var(--text-primary);
}

.folder-btn.active {
  background: rgba(0,113,227,0.1);
  color: var(--accent);
  font-weight: 600;
}

.folder-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.sidebar-footer {
  padding: 12px;
  border-top: 1px solid var(--border);
  flex-shrink: 0;
}

.settings-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 9px 12px;
  border: none;
  background: transparent;
  border-radius: var(--radius-sm);
  font-size: 13.5px;
  color: var(--text-secondary);
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}

.settings-btn:hover {
  background: rgba(0,0,0,0.04);
  color: var(--text-primary);
}
```

- [ ] **Step 3: Wire `activeTab`/`onSelectTab` and always-render the sidebar in `src/App.jsx`**

In `src/App.jsx`, change the `showSidebar` line and the `Sidebar` render block:

```jsx
  const showSidebar = activeTab === 'folders'; // still used to gate the folder-scoped search bar below
```

Replace the sidebar render block (currently `{showSidebar && (<Sidebar ... />)}`) with:

```jsx
      <Sidebar
        folders={folders}
        selectedFolderId={selectedFolderId}
        onSelectFolder={setSelectedFolderId}
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
        onSettings={() => setShowSettings(true)}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
      />
```

Leave the rest of `App.jsx` (toolbar, tab-nav buttons, search bar gating, main-body,
settings modal) unchanged in this task — Task 8 adds the `'todo'` render branch.

- [ ] **Step 4: Build and visually verify**

Run: `npm run build`, reload the unpacked extension in Chrome, open a new tab.

Expected: sidebar is always visible with Home/Folders/To-Do nav pills at the top; folder
list only appears beneath when Folders is active; clicking To-Do highlights it (though
its content pane doesn't render yet — that's Task 8); no console errors.

- [ ] **Step 5: Commit**

```bash
git add src/components/Sidebar.jsx src/styles/Sidebar.css src/App.jsx
git commit -m "feat: always-render sidebar with Home/Folders/To-Do navigation"
```

---

## Task 7: Card, grid, search bar, and modal restyle

**Files:**
- Modify: `src/styles/SearchBar.css`
- Modify: `src/styles/ShortcutGrid.css`
- Modify: `src/styles/ShortcutCard.css`
- Modify: `src/styles/HomeTab.css`
- Modify: `src/styles/SettingsModal.css`
- Modify: `src/styles/EditModal.css`

**Interfaces:**
- Consumes: tokens from Task 3. No JSX changes in this task — every class name below
  already exists in the corresponding `.jsx` files (`ShortcutCard.jsx`, `HomeTab.jsx`,
  `SettingsModal.jsx`, `App.jsx`'s inline quick-add modal) and must be preserved exactly.

- [ ] **Step 1: Confirm the class inventory for each file before rewriting**

Run, for each target stylesheet, a check against its paired component to make sure no
class gets dropped:

```bash
diff <(grep -oE 'className="[^"]*"' src/components/ShortcutCard.jsx | grep -oE '[a-zA-Z][a-zA-Z0-9_-]*' | sort -u) \
     <(grep -oE '\.[a-zA-Z][a-zA-Z0-9_-]*' src/styles/ShortcutCard.css | tr -d '.' | sort -u)
```

Use this to sanity-check the new CSS you write in the next steps covers every class
referenced in JSX (context-menu classes like `context-menu`, `context-menu-item`,
`danger` live in multiple files — keep them consistent).

- [ ] **Step 2: Replace `src/styles/SearchBar.css`**

```css
.search-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  max-width: 360px;
  padding: 8px 14px;
  border-radius: 999px;
  background: var(--glass-surface);
  backdrop-filter: blur(16px);
  border: 1px solid var(--border);
  transition: border-color 0.25s ease, box-shadow 0.25s ease;
}

.search-bar:focus-within {
  border-color: var(--border-hover);
  box-shadow: 0 0 0 4px rgba(0,113,227,0.08);
}

.search-bar input {
  flex: 1;
  border: none;
  outline: none;
  background: transparent;
  font-size: 13.5px;
  font-family: inherit;
  color: var(--text-primary);
}

.search-bar input::placeholder {
  color: var(--text-tertiary);
}

.search-icon,
.search-clear {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-tertiary);
  background: transparent;
  border: none;
  cursor: pointer;
}

.search-clear:hover {
  color: var(--text-primary);
}
```

- [ ] **Step 3: Replace `src/styles/ShortcutGrid.css`**

```css
.shortcut-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 16px;
  padding-bottom: 40px;
}

@media (max-width: 1024px) {
  .shortcut-grid { grid-template-columns: repeat(auto-fill, minmax(100px, 1fr)); gap: 12px; }
}

@media (max-width: 640px) {
  .shortcut-grid { grid-template-columns: repeat(auto-fill, minmax(88px, 1fr)); gap: 10px; }
}

.shortcut-grid-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 200px;
  color: var(--text-tertiary);
  font-size: 14px;
}
```

- [ ] **Step 4: Replace `src/styles/ShortcutCard.css`**

```css
.shortcut-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  height: 108px;
  padding: 16px 10px 12px;
  border-radius: var(--radius-md);
  background: var(--glass-surface);
  backdrop-filter: blur(16px);
  border: 1px solid var(--border);
  cursor: pointer;
  transition: transform 0.3s var(--ease-liquid), box-shadow 0.3s ease, border-color 0.3s ease;
}

.shortcut-card:hover {
  transform: translateY(-3px) scale(1.02);
  box-shadow: var(--shadow-lg);
  border-color: var(--border-hover);
}

.shortcut-icon {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  overflow: hidden;
  background: rgba(255,255,255,0.6);
}

.shortcut-icon img {
  width: 24px;
  height: 24px;
  object-fit: contain;
}

.initials-badge {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 13px;
  font-weight: 600;
}

.shortcut-name {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text-primary);
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.shortcut-domain {
  font-size: 10.5px;
  color: var(--text-tertiary);
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.menu-btn,
.home-menu-btn {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: none;
  background: rgba(255,255,255,0.7);
  color: var(--text-secondary);
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.2s ease, background 0.2s ease;
}

.shortcut-card:hover .menu-btn,
.home-shortcut-card:hover .home-menu-btn {
  opacity: 1;
}

.menu-btn:hover,
.home-menu-btn:hover {
  background: #fff;
}

.context-menu {
  position: fixed;
  min-width: 160px;
  padding: 6px;
  border-radius: var(--radius-sm);
  background: var(--glass-surface-2);
  backdrop-filter: blur(20px) saturate(180%);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-lg);
  z-index: 1000;
}

.context-menu-item {
  display: block;
  width: 100%;
  padding: 8px 10px;
  border: none;
  background: transparent;
  border-radius: 6px;
  text-align: left;
  font-size: 13px;
  color: var(--text-primary);
  cursor: pointer;
  transition: background 0.15s ease;
}

.context-menu-item:hover {
  background: rgba(0,0,0,0.05);
}

.context-menu-item.danger {
  color: #ff3b30;
}

.context-menu-item.danger:hover {
  background: rgba(255,59,48,0.08);
}
```

- [ ] **Step 5: Replace `src/styles/HomeTab.css`**

```css
.home-tab {
  height: 100%;
  overflow-y: auto;
  padding: 60px 40px 40px;
  display: flex;
  flex-direction: column;
  align-items: center;
  position: relative;
  z-index: 1;
}

.home-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  margin-bottom: 48px;
}

.home-clock {
  font-size: 64px;
  font-weight: 700;
  letter-spacing: -0.03em;
  color: var(--text-primary);
}

.home-greeting {
  font-size: 16px;
  color: var(--text-secondary);
  margin-bottom: 14px;
}

.home-search-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 480px;
  max-width: 90vw;
  padding: 12px 18px;
  border-radius: 999px;
  background: var(--glass-surface);
  backdrop-filter: blur(20px) saturate(180%);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-md);
  transition: box-shadow 0.25s ease, border-color 0.25s ease;
}

.home-search-wrap:focus-within {
  border-color: var(--border-hover);
  box-shadow: 0 0 0 4px rgba(0,113,227,0.08), var(--shadow-md);
}

.home-search-icon {
  display: flex;
  color: var(--text-tertiary);
}

.home-search {
  flex: 1;
  border: none;
  outline: none;
  background: transparent;
  font-size: 15px;
  font-family: inherit;
  color: var(--text-primary);
}

.home-search::placeholder {
  color: var(--text-tertiary);
}

.home-grid-wrapper {
  width: 100%;
  max-width: 900px;
}

.home-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
  gap: 18px;
}

.home-shortcut-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 16px 8px 12px;
  border-radius: var(--radius-md);
  background: var(--glass-surface);
  backdrop-filter: blur(16px);
  border: 1px solid var(--border);
  cursor: pointer;
  transition: transform 0.3s var(--ease-liquid), box-shadow 0.3s ease, border-color 0.3s ease;
}

.home-shortcut-card:hover {
  transform: translateY(-3px) scale(1.02);
  box-shadow: var(--shadow-lg);
  border-color: var(--border-hover);
}

.home-shortcut-icon {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  overflow: hidden;
  background: rgba(255,255,255,0.6);
}

.home-initials {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  border-radius: 10px;
}

.home-shortcut-name {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text-primary);
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.home-add-slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 16px 8px;
  border-radius: var(--radius-md);
  border: 1.5px dashed var(--border-hover);
  color: var(--text-tertiary);
  cursor: pointer;
  transition: background 0.25s ease, transform 0.25s var(--ease-liquid);
}

.home-add-slot:hover {
  background: rgba(0,113,227,0.05);
  transform: translateY(-2px);
}

.home-add-icon {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  background: rgba(0,113,227,0.08);
  color: var(--accent);
}

.home-drag-wrapper {
  transition: opacity 0.2s ease;
}

.home-dragging {
  opacity: 0.4;
}

.home-drag-over {
  outline: 2px dashed var(--border-hover);
  border-radius: var(--radius-md);
}
```

- [ ] **Step 6: Replace `src/styles/SettingsModal.css`**

```css
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.25);
  backdrop-filter: blur(4px);
  z-index: 100;
}

.settings-modal {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 480px;
  max-width: 92vw;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
  background: var(--glass-surface-2);
  backdrop-filter: blur(24px) saturate(180%);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
  z-index: 101;
  animation: modal-spring-in 0.4s var(--ease-liquid);
}

@keyframes modal-spring-in {
  from { opacity: 0; transform: translate(-50%, -46%) scale(0.94); }
  to   { opacity: 1; transform: translate(-50%, -50%) scale(1); }
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px 12px;
}

.modal-header h2 {
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary);
}

.modal-close {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: none;
  background: rgba(0,0,0,0.05);
  color: var(--text-secondary);
  cursor: pointer;
  transition: background 0.2s ease;
}

.modal-close:hover {
  background: rgba(0,0,0,0.1);
}

.modal-tabs {
  display: flex;
  gap: 4px;
  padding: 0 24px;
  margin-bottom: 8px;
}

.modal-tabs .tab-btn {
  padding: 8px 14px;
  border: none;
  background: transparent;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
  cursor: pointer;
  transition: background 0.25s var(--ease-liquid), color 0.2s ease;
}

.modal-tabs .tab-btn.active {
  background: rgba(0,113,227,0.1);
  color: var(--accent);
  font-weight: 600;
}

.modal-content {
  padding: 12px 24px 24px;
  overflow-y: auto;
}

.form-group {
  margin-bottom: 16px;
}

.form-group label {
  display: block;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-secondary);
  margin-bottom: 6px;
}

.form-group input,
.form-group select {
  width: 100%;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: rgba(255,255,255,0.6);
  font-size: 14px;
  font-family: inherit;
  color: var(--text-primary);
  outline: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.form-group input:focus,
.form-group select:focus {
  border-color: var(--border-hover);
  box-shadow: 0 0 0 4px rgba(0,113,227,0.08);
}

.color-picker {
  display: flex;
  gap: 10px;
}

.color-option {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 2px solid transparent;
  cursor: pointer;
  transition: transform 0.2s var(--ease-liquid), border-color 0.2s ease;
}

.color-option:hover {
  transform: scale(1.12);
}

.color-option.selected {
  border-color: var(--text-primary);
}

.form-btn {
  width: 100%;
  padding: 11px;
  border: none;
  border-radius: var(--radius-sm);
  background: var(--accent-gradient);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.2s var(--ease-liquid), box-shadow 0.2s ease;
}

.form-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 18px rgba(0,113,227,0.3);
}

.folder-list-manage {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.folder-item-manage {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  background: rgba(255,255,255,0.5);
  border: 1px solid var(--border);
}

.folder-item-info {
  display: flex;
  align-items: center;
  gap: 10px;
}

.folder-color-badge {
  width: 12px;
  height: 12px;
  border-radius: 50%;
}

.folder-item-name {
  font-size: 13.5px;
  color: var(--text-primary);
}

.folder-item-actions {
  display: flex;
  gap: 6px;
}

.btn-edit,
.btn-delete {
  padding: 5px 10px;
  border: none;
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.2s ease;
}

.btn-edit {
  background: rgba(0,113,227,0.1);
  color: var(--accent);
}

.btn-edit:hover {
  background: rgba(0,113,227,0.18);
}

.btn-delete {
  background: rgba(255,59,48,0.1);
  color: #ff3b30;
}

.btn-delete:hover {
  background: rgba(255,59,48,0.18);
}
```

- [ ] **Step 7: Replace `src/styles/EditModal.css`**

```css
.edit-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.25);
  backdrop-filter: blur(4px);
  z-index: 100;
}

.edit-modal {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 400px;
  max-width: 90vw;
  background: var(--glass-surface-2);
  backdrop-filter: blur(24px) saturate(180%);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
  z-index: 101;
  animation: modal-spring-in 0.4s var(--ease-liquid);
}

.edit-modal-header {
  padding: 20px 22px 8px;
}

.edit-modal-header h3 {
  font-size: 16px;
  font-weight: 700;
  color: var(--text-primary);
}

.edit-modal-body {
  padding: 8px 22px;
}

.edit-form-group {
  margin-bottom: 14px;
}

.edit-form-group label {
  display: block;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
  margin-bottom: 6px;
}

.edit-form-group input {
  width: 100%;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: rgba(255,255,255,0.6);
  font-size: 14px;
  font-family: inherit;
  color: var(--text-primary);
  outline: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.edit-form-group input:focus {
  border-color: var(--border-hover);
  box-shadow: 0 0 0 4px rgba(0,113,227,0.08);
}

.edit-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 16px 22px 22px;
}

.edit-btn-cancel,
.edit-btn-save {
  padding: 9px 18px;
  border: none;
  border-radius: var(--radius-sm);
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.2s var(--ease-liquid), box-shadow 0.2s ease, background 0.2s ease;
}

.edit-btn-cancel {
  background: rgba(0,0,0,0.05);
  color: var(--text-secondary);
}

.edit-btn-cancel:hover {
  background: rgba(0,0,0,0.09);
}

.edit-btn-save {
  background: var(--accent-gradient);
  color: #fff;
}

.edit-btn-save:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 18px rgba(0,113,227,0.3);
}
```

- [ ] **Step 8: Build and visually verify**

Run: `npm run build`, reload the unpacked extension, check the Home tab (pinned grid,
search bar), Folders tab (shortcut grid/cards, context menu via right-click ⋮ button),
Settings modal (gear icon), and the quick-add modal (FAB + button).

Expected: all glass surfaces, pill buttons, spring-hover cards, no unstyled/broken
elements, no console errors.

- [ ] **Step 9: Commit**

```bash
git add src/styles/SearchBar.css src/styles/ShortcutGrid.css src/styles/ShortcutCard.css src/styles/HomeTab.css src/styles/SettingsModal.css src/styles/EditModal.css
git commit -m "feat: restyle cards, grid, search bar, and modals to liquid glass"
```

---

## Task 8: Wire TodoTab into App navigation

**Files:**
- Modify: `src/App.jsx`

**Interfaces:**
- Consumes: `TodoTab` default export from Task 4.

- [ ] **Step 1: Import `TodoTab` in `src/App.jsx`**

Add near the other component imports:

```jsx
import TodoTab from './components/TodoTab';
```

- [ ] **Step 2: Add the `'todo'` render branch**

In `src/App.jsx`, immediately after the `{activeTab === 'home' && <HomeTab />}` line,
add:

```jsx
        {activeTab === 'todo' && <TodoTab />}
```

- [ ] **Step 3: Build and manually verify the full navigation flow**

Run: `npm run build`, reload the unpacked extension, open a new tab.

Manual test checklist:
1. Click "To-Do" in the sidebar → the to-do panel renders, input is auto-focused.
2. Type "Buy milk", press Enter → item appears in the list, remaining count shows "1 remaining".
3. Click the checkbox → item shows strikethrough, footer shows "1 completed", "Clear completed" link appears.
4. Click "Clear completed" → item disappears, footer hides.
5. Add two items, drag the second above the first by its row → order persists after a page reload (reopen the new tab).
6. Click the delete (×) button on a row (visible on hover) → item is removed.
7. Switch to Home tab and back to To-Do → list still has the correct un-cleared items (confirms IndexedDB persistence).

Expected: all seven steps behave as described, no console errors.

- [ ] **Step 4: Commit**

```bash
git add src/App.jsx
git commit -m "feat: wire TodoTab into app navigation"
```

---

## Task 9: Full-app verification pass

**Files:** none (verification only)

- [ ] **Step 1: Run the full automated test suite**

Run: `npx jest`
Expected: all DB-layer tests from Task 2 pass (5 tests), 0 failures.

- [ ] **Step 2: Production build**

Run: `npm run build`
Expected: clean build, no warnings about missing CSS classes or broken imports.

- [ ] **Step 3: Fresh-install manual smoke test**

In Chrome, remove the previously loaded unpacked extension, then Load unpacked again
pointing at `dist/` (this exercises the `DB_VERSION` bump from a clean IndexedDB —
important since Task 2 changed `DB_VERSION` from 2 to 3, and existing users need the
upgrade path exercised, not just a fresh DB).

Checklist:
1. New tab opens with light liquid-glass theme, ambient blobs visible, no dark colors
   remaining anywhere.
2. Home tab: clock, greeting, search bar, pinned shortcuts grid all render correctly;
   add/edit/delete a pinned shortcut works.
3. Folders tab: sidebar shows folder list beneath nav pills; selecting a folder filters
   the grid; search bar filters within the folder; add/edit/delete a shortcut via FAB
   and context menu works.
4. To-Do tab: full checklist from Task 8 Step 3 passes again post-build.
5. Settings modal: Add Folder, Manage Folders, Add Shortcut tabs all function.
6. Sidebar collapse/expand animates smoothly (300ms+ spring, no jank).
7. No console errors or warnings in DevTools across all three tabs.

- [ ] **Step 4: Update PROGRESS.md**

Read `PROGRESS.md`, and append a new session entry documenting: full Apple-style
liquid glass redesign completed, to-do list feature added (IndexedDB `todos` store,
`TodoTab` component, sidebar navigation), DB version bumped to 3, Jest test
infrastructure added for the DB layer.

- [ ] **Step 5: Final commit**

```bash
git add PROGRESS.md
git commit -m "docs: update PROGRESS.md for liquid glass redesign + todo feature"
```

---

## Self-Review Notes

- **Spec coverage:** Task 3 covers spec section 1 (tokens). Tasks 5–7 cover spec
  section 2 (component restyle, one task per file group as listed). Task 2 covers
  spec section 3 (todo data layer). Task 4 covers spec section 4 (todo UI). Tasks 6
  and 8 cover spec section 5 (navigation wiring — sidebar nav items in Task 6,
  `'todo'` render branch in Task 8, split because Task 6's sidebar changes are
  independently testable before `TodoTab` is wired in). All spec sections have a
  corresponding task.
- **Placeholder scan:** no TBD/TODO markers; every step includes complete, runnable
  code or exact verification commands.
- **Type consistency:** `getTodos/addTodo/updateTodo/deleteTodo/deleteCompletedTodos`
  signatures match between Task 2 (definition) and Task 4 (consumption). `Sidebar`'s
  new `activeTab`/`onSelectTab` props match between Task 6's component definition and
  its `App.jsx` call site. `TodoTab` default export with no props matches between
  Task 4 (definition) and Task 8 (usage).
