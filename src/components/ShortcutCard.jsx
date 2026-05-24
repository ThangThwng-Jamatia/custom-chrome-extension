import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import '../styles/ShortcutCard.css';

export default function ShortcutCard({ shortcut, onDelete, onEdit }) {
  const [favicon, setFavicon] = useState(null);
  const [initials, setInitials] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
  const menuRef = useRef(null);
  const btnRef = useRef(null);

  useEffect(() => {
    loadFavicon();
    generateInitials();
  }, [shortcut.url, shortcut.name]);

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

  const generateInitials = () => {
    const name = shortcut.name || shortcut.url;
    const parts = name.split(' ');
    setInitials(parts.map(p => p[0]).join('').toUpperCase().slice(0, 2) || '?');
  };

  const loadFavicon = async () => {
    try {
      const domain = new URL(shortcut.url).hostname;
      const iconUrl = `https://icon.horse/icon/${domain}`;
      const img = new Image();
      img.onload = () => setFavicon(iconUrl);
      img.onerror = () => setFavicon(null);
      img.src = iconUrl;
    } catch {
      setFavicon(null);
    }
  };

  const handleCardClick = (e) => {
    if (e.target.closest('.menu-btn') || e.target.closest('.context-menu')) return;
    try {
      chrome.tabs.create({ url: shortcut.url });
    } catch {
      window.open(shortcut.url, '_blank');
    }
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

  const getColorForInitials = () => {
    const colors = ['#3b82f6', '#8b5cf6', '#ec4899', '#f97316', '#10b981', '#f59e0b'];
    return colors[(shortcut.name || '').charCodeAt(0) % colors.length];
  };

  return (
    <div className="shortcut-card" onClick={handleCardClick}>
      <button
        ref={btnRef}
        className="menu-btn"
        onClick={handleMenuClick}
        title="Options"
      >
        ⋮
      </button>

      <div className="shortcut-icon">
        {favicon ? (
          <img src={favicon} alt={shortcut.name} />
        ) : (
          <div className="initials-badge" style={{ backgroundColor: getColorForInitials() }}>
            {initials}
          </div>
        )}
      </div>
      <span className="shortcut-name">{shortcut.name}</span>
      {shortcut.url && (() => {
        try {
          return <span className="shortcut-domain">{new URL(shortcut.url).hostname.replace(/^www\./, '')}</span>;
        } catch { return null; }
      })()}

      {menuOpen && ReactDOM.createPortal(
        <div
          ref={menuRef}
          className="context-menu"
          style={{ top: menuPos.top, left: menuPos.left }}
          onClick={e => e.stopPropagation()}
        >
          <button
            className="context-menu-item"
            onClick={() => { setMenuOpen(false); onEdit(shortcut); }}
          >
            Edit shortcut
          </button>
          <button
            className="context-menu-item danger"
            onClick={() => { setMenuOpen(false); onDelete(shortcut.id); }}
          >
            Remove
          </button>
        </div>,
        document.body
      )}
    </div>
  );
}
