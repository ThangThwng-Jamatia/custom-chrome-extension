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
