import {
  initDB, addTodo, getTodos, updateTodo, deleteTodo, deleteCompletedTodos,
  addFolder, addShortcut, addPinnedShortcut, exportAllData, importAllData
} from './index';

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

test('exportAllData returns every store, populated', async () => {
  await addFolder({ id: 'f1', name: 'Work', color: '#3b82f6', order: 0 });
  await addShortcut({ id: 's1', folderId: 'f1', name: 'Gmail', url: 'https://gmail.com', order: 0 });
  await addPinnedShortcut({ id: 'p1', name: 'Gmail', url: 'https://gmail.com', order: 0 });
  await addTodo({ id: 't1', text: 'Buy milk', order: 0 });

  const data = await exportAllData();

  expect(data.folders).toEqual([expect.objectContaining({ id: 'f1', name: 'Work' })]);
  expect(data.shortcuts).toEqual([expect.objectContaining({ id: 's1', name: 'Gmail' })]);
  expect(data.pinnedShortcuts).toEqual([expect.objectContaining({ id: 'p1' })]);
  expect(data.todos).toEqual([expect.objectContaining({ id: 't1', text: 'Buy milk' })]);
  expect(data.exportedAt).toBeTruthy();
});

test('importAllData restores an exported backup into a fresh database', async () => {
  await addFolder({ id: 'f1', name: 'Work', color: '#3b82f6', order: 0 });
  await addShortcut({ id: 's1', folderId: 'f1', name: 'Gmail', url: 'https://gmail.com', order: 0 });
  await addPinnedShortcut({ id: 'p1', name: 'Gmail', url: 'https://gmail.com', order: 0 });
  await addTodo({ id: 't1', text: 'Buy milk', order: 0 });

  const backup = await exportAllData();

  // Simulate a fresh install losing the old database.
  indexedDB = new IDBFactory();
  await initDB();

  await importAllData(backup);

  const restored = await exportAllData();
  expect(restored.folders).toEqual([expect.objectContaining({ id: 'f1', name: 'Work' })]);
  expect(restored.shortcuts).toEqual([expect.objectContaining({ id: 's1', name: 'Gmail' })]);
  expect(restored.pinnedShortcuts).toEqual([expect.objectContaining({ id: 'p1' })]);
  expect(restored.todos).toEqual([expect.objectContaining({ id: 't1', text: 'Buy milk' })]);
});

test('importAllData rejects a non-object payload', async () => {
  await expect(importAllData(null)).rejects.toThrow('Invalid backup file');
  await expect(importAllData('not an object')).rejects.toThrow('Invalid backup file');
});
