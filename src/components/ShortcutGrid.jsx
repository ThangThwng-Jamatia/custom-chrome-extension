import React, { useState, useRef } from 'react';
import ShortcutCard from './ShortcutCard';
import { updateShortcut, deleteShortcut } from '../db/index';
import '../styles/ShortcutGrid.css';
import '../styles/EditModal.css';

export default function ShortcutGrid({ shortcuts, onRefresh }) {
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', url: '' });

  // Drag state
  const dragIndex = useRef(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);

  // ── Edit modal ──────────────────────────────────────────────────────────────
  const handleEdit = (shortcut) => {
    setEditing(shortcut);
    setForm({ name: shortcut.name, url: shortcut.url });
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.url.trim()) return;
    try {
      await updateShortcut(editing.id, { name: form.name.trim(), url: form.url.trim() });
      setEditing(null);
      onRefresh();
    } catch (err) {
      console.error('Failed to update shortcut:', err);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteShortcut(id);
      onRefresh();
    } catch (err) {
      console.error('Failed to delete shortcut:', err);
    }
  };

  // ── Drag handlers ───────────────────────────────────────────────────────────
  const handleDragStart = (e, index) => {
    dragIndex.current = index;
    e.dataTransfer.effectAllowed = 'move';
    // Slight delay so the ghost image renders before we style the card
    setTimeout(() => {
      e.target.closest('.shortcut-card').classList.add('dragging');
    }, 0);
  };

  const handleDragEnd = (e) => {
    e.target.closest('.shortcut-card')?.classList.remove('dragging');
    setDragOverIndex(null);
    dragIndex.current = null;
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (index !== dragIndex.current) setDragOverIndex(index);
  };

  const handleDragLeave = () => {
    setDragOverIndex(null);
  };

  const handleDrop = async (e, dropIndex) => {
    e.preventDefault();
    const from = dragIndex.current;
    if (from === null || from === dropIndex) {
      setDragOverIndex(null);
      return;
    }

    // Reorder in memory
    const reordered = [...shortcuts];
    const [moved] = reordered.splice(from, 1);
    reordered.splice(dropIndex, 0, moved);

    setDragOverIndex(null);
    dragIndex.current = null;

    // Persist new order to IndexedDB
    try {
      await Promise.all(
        reordered.map((s, i) => updateShortcut(s.id, { order: i }))
      );
      onRefresh();
    } catch (err) {
      console.error('Failed to save new order:', err);
      onRefresh();
    }
  };

  // ── Render ──────────────────────────────────────────────────────────────────
  if (shortcuts.length === 0) {
    return (
      <div className="shortcut-grid-empty">
        <p>No shortcuts in this folder yet.</p>
      </div>
    );
  }

  return (
    <>
      <div className="shortcut-grid">
        {shortcuts.map((shortcut, index) => (
          <div
            key={shortcut.id}
            className={`drag-wrapper ${dragOverIndex === index ? 'drag-over' : ''}`}
            draggable
            onDragStart={e => handleDragStart(e, index)}
            onDragEnd={handleDragEnd}
            onDragOver={e => handleDragOver(e, index)}
            onDragLeave={handleDragLeave}
            onDrop={e => handleDrop(e, index)}
          >
            <ShortcutCard
              shortcut={shortcut}
              onDelete={handleDelete}
              onEdit={handleEdit}
            />
          </div>
        ))}
      </div>

      {editing && (
        <>
          <div className="edit-modal-overlay" onClick={() => setEditing(null)} />
          <div className="edit-modal">
            <div className="edit-modal-header">
              <h3>Edit shortcut</h3>
            </div>
            <div className="edit-modal-body">
              <div className="edit-form-group">
                <label>Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="Shortcut name"
                  autoFocus
                />
              </div>
              <div className="edit-form-group">
                <label>URL</label>
                <input
                  type="url"
                  value={form.url}
                  onChange={e => setForm(f => ({ ...f, url: e.target.value }))}
                  placeholder="https://example.com"
                  onKeyDown={e => e.key === 'Enter' && handleSave()}
                />
              </div>
            </div>
            <div className="edit-modal-footer">
              <button className="edit-btn-cancel" onClick={() => setEditing(null)}>Cancel</button>
              <button className="edit-btn-save" onClick={handleSave}>Save</button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
