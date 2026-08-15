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
