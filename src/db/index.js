const DB_NAME = 'CustomChromeTab';
const DB_VERSION = 3;
const FOLDERS_STORE = 'folders';
const SHORTCUTS_STORE = 'shortcuts';
const FAVICONS_STORE = 'favicons';
const PINNED_STORE = 'pinnedShortcuts';
const TODOS_STORE = 'todos';

let db = null;

export async function initDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      db = request.result;
      resolve(db);
    };

    request.onupgradeneeded = (event) => {
      const database = event.target.result;

      // Create folders store
      if (!database.objectStoreNames.contains(FOLDERS_STORE)) {
        const folderStore = database.createObjectStore(FOLDERS_STORE, { keyPath: 'id' });
        folderStore.createIndex('name', 'name', { unique: false });
      }

      // Create shortcuts store
      if (!database.objectStoreNames.contains(SHORTCUTS_STORE)) {
        const shortcutStore = database.createObjectStore(SHORTCUTS_STORE, { keyPath: 'id' });
        shortcutStore.createIndex('folderId', 'folderId', { unique: false });
      }

      // Create favicons cache store
      if (!database.objectStoreNames.contains(FAVICONS_STORE)) {
        database.createObjectStore(FAVICONS_STORE, { keyPath: 'domain' });
      }

      // Create pinned shortcuts store (for home tab)
      if (!database.objectStoreNames.contains(PINNED_STORE)) {
        const pinnedStore = database.createObjectStore(PINNED_STORE, { keyPath: 'id' });
        pinnedStore.createIndex('order', 'order', { unique: false });
      }

      // Create todos store
      if (!database.objectStoreNames.contains(TODOS_STORE)) {
        const todoStore = database.createObjectStore(TODOS_STORE, { keyPath: 'id' });
        todoStore.createIndex('order', 'order', { unique: false });
      }
    };
  });
}

export async function getDB() {
  if (!db) {
    await initDB();
  }
  return db;
}

export async function addFolder(folder) {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([FOLDERS_STORE], 'readwrite');
    const store = transaction.objectStore(FOLDERS_STORE);
    const record = {
      createdAt: new Date().toISOString(),
      ...folder,
      id: folder.id || Date.now().toString()
    };
    const request = store.put(record);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

export async function getFolders() {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([FOLDERS_STORE], 'readonly');
    const store = transaction.objectStore(FOLDERS_STORE);
    const request = store.getAll();

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

export async function updateFolder(id, updates) {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([FOLDERS_STORE], 'readwrite');
    const store = transaction.objectStore(FOLDERS_STORE);
    const getRequest = store.get(id);

    getRequest.onsuccess = () => {
      const folder = getRequest.result;
      const updateRequest = store.put({ ...folder, ...updates });
      updateRequest.onerror = () => reject(updateRequest.error);
      updateRequest.onsuccess = () => resolve(updateRequest.result);
    };

    getRequest.onerror = () => reject(getRequest.error);
  });
}

export async function deleteFolder(id) {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([FOLDERS_STORE], 'readwrite');
    const store = transaction.objectStore(FOLDERS_STORE);
    const request = store.delete(id);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
}

export async function addShortcut(shortcut) {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([SHORTCUTS_STORE], 'readwrite');
    const store = transaction.objectStore(SHORTCUTS_STORE);
    const record = {
      createdAt: new Date().toISOString(),
      ...shortcut,
      id: shortcut.id || Date.now().toString()
    };
    const request = store.put(record);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

export async function getShortcutsByFolder(folderId) {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([SHORTCUTS_STORE], 'readonly');
    const store = transaction.objectStore(SHORTCUTS_STORE);
    const index = store.index('folderId');
    const request = index.getAll(folderId);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

export async function updateShortcut(id, updates) {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([SHORTCUTS_STORE], 'readwrite');
    const store = transaction.objectStore(SHORTCUTS_STORE);
    const getRequest = store.get(id);

    getRequest.onsuccess = () => {
      const shortcut = getRequest.result;
      const updateRequest = store.put({ ...shortcut, ...updates });
      updateRequest.onerror = () => reject(updateRequest.error);
      updateRequest.onsuccess = () => resolve(updateRequest.result);
    };

    getRequest.onerror = () => reject(getRequest.error);
  });
}

export async function deleteShortcut(id) {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([SHORTCUTS_STORE], 'readwrite');
    const store = transaction.objectStore(SHORTCUTS_STORE);
    const request = store.delete(id);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
}

export async function cacheFavicon(domain, dataUrl) {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([FAVICONS_STORE], 'readwrite');
    const store = transaction.objectStore(FAVICONS_STORE);
    const request = store.put({ domain, dataUrl, cachedAt: new Date().toISOString() });

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
}

export async function getCachedFavicon(domain) {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([FAVICONS_STORE], 'readonly');
    const store = transaction.objectStore(FAVICONS_STORE);
    const request = store.get(domain);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result?.dataUrl || null);
  });
}

// --- Pinned shortcuts (home tab) ---

export async function getPinnedShortcuts() {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([PINNED_STORE], 'readonly');
    const store = transaction.objectStore(PINNED_STORE);
    const request = store.getAll();
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const sorted = (request.result || []).sort((a, b) => a.order - b.order);
      resolve(sorted);
    };
  });
}

export async function addPinnedShortcut(shortcut) {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([PINNED_STORE], 'readwrite');
    const store = transaction.objectStore(PINNED_STORE);
    const record = {
      createdAt: new Date().toISOString(),
      ...shortcut,
      id: shortcut.id || Date.now().toString()
    };
    const request = store.put(record);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

export async function updatePinnedShortcut(id, updates) {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([PINNED_STORE], 'readwrite');
    const store = transaction.objectStore(PINNED_STORE);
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

export async function deletePinnedShortcut(id) {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([PINNED_STORE], 'readwrite');
    const store = transaction.objectStore(PINNED_STORE);
    const request = store.delete(id);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
}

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

// --- Backup (export / import) ---

export async function exportAllData() {
  const [folders, allShortcuts, pinnedShortcuts, todos] = await Promise.all([
    getFolders(),
    (async () => {
      const database = await getDB();
      return new Promise((resolve, reject) => {
        const transaction = database.transaction([SHORTCUTS_STORE], 'readonly');
        const request = transaction.objectStore(SHORTCUTS_STORE).getAll();
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result || []);
      });
    })(),
    getPinnedShortcuts(),
    getTodos()
  ]);

  return {
    exportedAt: new Date().toISOString(),
    version: 1,
    folders,
    shortcuts: allShortcuts,
    pinnedShortcuts,
    todos
  };
}

export async function importAllData(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid backup file');
  }

  const database = await getDB();
  const stores = [FOLDERS_STORE, SHORTCUTS_STORE, PINNED_STORE, TODOS_STORE];

  await new Promise((resolve, reject) => {
    const transaction = database.transaction(stores, 'readwrite');

    (data.folders || []).forEach(record => transaction.objectStore(FOLDERS_STORE).put(record));
    (data.shortcuts || []).forEach(record => transaction.objectStore(SHORTCUTS_STORE).put(record));
    (data.pinnedShortcuts || []).forEach(record => transaction.objectStore(PINNED_STORE).put(record));
    (data.todos || []).forEach(record => transaction.objectStore(TODOS_STORE).put(record));

    transaction.onerror = () => reject(transaction.error);
    transaction.oncomplete = () => resolve();
  });
}
