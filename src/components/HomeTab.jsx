import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import { getPinnedShortcuts, addPinnedShortcut, updatePinnedShortcut, deletePinnedShortcut } from '../db/index';
import '../styles/HomeTab.css';

const MAX_PINNED = 30;

function useClock() {
  const [time, setTime] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return time;
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function FaviconImg({ url, name }) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    try {
      const domain = new URL(url).hostname;
      const iconUrl = `https://icon.horse/icon/${domain}`;
      const img = new Image();
      img.onload = () => setSrc(iconUrl);
      img.onerror = () => setSrc(null);
      img.src = iconUrl;
    } catch { setSrc(null); }
  }, [url]);

  if (src) return <img src={src} alt={name} style={{ width: 28, height: 28, objectFit: 'contain' }} />;

  const initials = name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) || '?';
  const colors = ['#3b82f6', '#8b5cf6', '#ec4899', '#f97316', '#10b981', '#f59e0b'];
  const bg = colors[name.charCodeAt(0) % colors.length];
  return <div className="home-initials" style={{ background: bg }}>{initials}</div>;
}

function PinnedCard({ shortcut, onEdit, onDelete }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
  const menuRef = useRef(null);
  const btnRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target) &&
          btnRef.current && !btnRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menuOpen]);

  const handleCardClick = (e) => {
    if (e.target.closest('.home-menu-btn') || e.target.closest('.context-menu')) return;
    try { chrome.tabs.create({ url: shortcut.url }); } catch { window.open(shortcut.url, '_blank'); }
  };

  const handleMenuClick = (e) => {
    e.stopPropagation();
    const rect = btnRef.current.getBoundingClientRect();
    const menuWidth = 180;
    const menuHeight = 90;
    let left = rect.right - menuWidth;
    let top = rect.bottom + 6;
    if (left < 8) left = 8;
    if (left + menuWidth > window.innerWidth - 8) left = window.innerWidth - menuWidth - 8;
    if (top + menuHeight > window.innerHeight - 8) top = rect.top - menuHeight - 6;
    setMenuPos({ top, left });
    setMenuOpen(prev => !prev);
  };

  return (
    <div className="home-shortcut-card" onClick={handleCardClick}>
      <button ref={btnRef} className="home-menu-btn" onClick={handleMenuClick} title="Options">⋮</button>
      <div className="home-shortcut-icon">
        <FaviconImg url={shortcut.url} name={shortcut.name} />
      </div>
      <span className="home-shortcut-name">{shortcut.name}</span>

      {menuOpen && ReactDOM.createPortal(
        <div
          ref={menuRef}
          className="context-menu"
          style={{ top: menuPos.top, left: menuPos.left }}
          onClick={e => e.stopPropagation()}
        >
          <button className="context-menu-item" onClick={() => { setMenuOpen(false); onEdit(shortcut); }}>Edit shortcut</button>
          <button className="context-menu-item danger" onClick={() => { setMenuOpen(false); onDelete(shortcut.id); }}>Remove</button>
        </div>,
        document.body
      )}
    </div>
  );
}

export default function HomeTab() {
  const time = useClock();
  const [pinned, setPinned] = useState([]);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', url: '' });
  const [isNew, setIsNew] = useState(false);

  // Drag state
  const dragIndex = useRef(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);

  useEffect(() => { loadPinned(); }, []);

  const loadPinned = async () => {
    try { setPinned(await getPinnedShortcuts()); } catch (e) { console.error(e); }
  };

  // ── Drag handlers ─────────────────────────────────────────────────────────
  const handleDragStart = (e, index) => {
    dragIndex.current = index;
    e.dataTransfer.effectAllowed = 'move';
    setTimeout(() => {
      e.target.closest('.home-drag-wrapper')?.classList.add('home-dragging');
    }, 0);
  };

  const handleDragEnd = (e) => {
    e.target.closest('.home-drag-wrapper')?.classList.remove('home-dragging');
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

    const reordered = [...pinned];
    const [moved] = reordered.splice(from, 1);
    reordered.splice(dropIndex, 0, moved);

    setDragOverIndex(null);
    dragIndex.current = null;

    try {
      await Promise.all(reordered.map((s, i) => updatePinnedShortcut(s.id, { order: i })));
      loadPinned();
    } catch (e) {
      console.error('Failed to save new pinned order:', e);
      loadPinned();
    }
  };

  const handleSearch = (e) => {
    if (e.key === 'Enter' && e.target.value.trim()) {
      const q = e.target.value.trim();
      const url = q.startsWith('http') ? q : `https://www.google.com/search?q=${encodeURIComponent(q)}`;
      try { chrome.tabs.create({ url }); } catch { window.open(url, '_blank'); }
      e.target.value = '';
    }
  };

  const openAdd = () => {
    setIsNew(true);
    setEditing({ id: null, name: '', url: '' });
    setForm({ name: '', url: '' });
  };

  const openEdit = (shortcut) => {
    setIsNew(false);
    setEditing(shortcut);
    setForm({ name: shortcut.name, url: shortcut.url });
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.url.trim()) return;
    try {
      if (isNew) {
        await addPinnedShortcut({
          id: Date.now().toString(),
          name: form.name.trim(),
          url: form.url.trim(),
          order: pinned.length
        });
      } else {
        await updatePinnedShortcut(editing.id, { name: form.name.trim(), url: form.url.trim() });
      }
      setEditing(null);
      loadPinned();
    } catch (e) { console.error(e); }
  };

  const handleDelete = async (id) => {
    try { await deletePinnedShortcut(id); loadPinned(); } catch (e) { console.error(e); }
  };

  const timeStr = time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="home-tab">
      <div className="home-hero">
        <div className="home-clock">{timeStr}</div>
        <div className="home-greeting">{getGreeting()}</div>
        <div className="home-search-wrap">
          <span className="home-search-icon">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
          </span>
          <input
            type="text"
            className="home-search"
            placeholder="Search Google or type a URL..."
            onKeyDown={handleSearch}
          />
        </div>
      </div>

      <div className="home-grid-wrapper">
        <div className="home-grid">
          {pinned.map((s, index) => (
            <div
              key={s.id}
              className={`home-drag-wrapper ${dragOverIndex === index ? 'home-drag-over' : ''}`}
              draggable
              onDragStart={e => handleDragStart(e, index)}
              onDragEnd={handleDragEnd}
              onDragOver={e => handleDragOver(e, index)}
              onDragLeave={() => setDragOverIndex(null)}
              onDrop={e => handleDrop(e, index)}
            >
              <PinnedCard shortcut={s} onEdit={openEdit} onDelete={handleDelete} />
            </div>
          ))}
          {pinned.length < MAX_PINNED && (
            <div className="home-add-slot" onClick={openAdd}>
              <div className="home-add-icon">+</div>
              <span className="home-shortcut-name">Add</span>
            </div>
          )}
        </div>
      </div>

      {editing && (
        <>
          <div className="edit-modal-overlay" onClick={() => setEditing(null)} />
          <div className="edit-modal">
            <div className="edit-modal-header">
              <h3>{isNew ? 'Add shortcut' : 'Edit shortcut'}</h3>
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
              <button className="edit-btn-save" onClick={handleSave}>{isNew ? 'Add' : 'Save'}</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
