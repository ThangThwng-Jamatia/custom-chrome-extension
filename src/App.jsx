import React, { useState, useEffect } from 'react';
import { initDB, getFolders, getShortcutsByFolder, addFolder, addShortcut } from './db/index';
import Sidebar from './components/Sidebar';
import SearchBar from './components/SearchBar';
import ShortcutGrid from './components/ShortcutGrid';
import SettingsModal from './components/SettingsModal';
import HomeTab from './components/HomeTab';
import TodoTab from './components/TodoTab';
import './styles/App.css';
import './styles/EditModal.css';

const DEFAULT_FOLDERS = [
  { id: '1', name: 'Productivity', color: '#3b82f6', order: 1 },
  { id: '2', name: 'Coding Tools', color: '#8b5cf6', order: 2 },
  { id: '3', name: 'Content Creation', color: '#ec4899', order: 3 },
  { id: '4', name: 'Sales & Marketing', color: '#f97316', order: 4 },
  { id: '5', name: 'Finance', color: '#10b981', order: 5 },
  { id: '6', name: 'Learning', color: '#f59e0b', order: 6 }
];

export default function App() {
  const [folders, setFolders] = useState([]);
  const [shortcuts, setShortcuts] = useState([]);
  const [selectedFolderId, setSelectedFolderId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [activeTab, setActiveTab] = useState('home'); // 'home' | 'folders'
  const [loading, setLoading] = useState(true);
  const [showAddShortcut, setShowAddShortcut] = useState(false);
  const [addForm, setAddForm] = useState({ name: '', url: '' });

  useEffect(() => {
    const init = async () => {
      try {
        await initDB();
        const loadedFolders = await getFolders();
        if (loadedFolders.length === 0) {
          for (const folder of DEFAULT_FOLDERS) {
            await addFolder(folder);
          }
          const newFolders = await getFolders();
          setFolders(newFolders);
          setSelectedFolderId(newFolders[0]?.id);
        } else {
          setFolders(loadedFolders);
          setSelectedFolderId(loadedFolders[0]?.id);
        }
      } catch (error) {
        console.error('Failed to initialize database:', error);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  useEffect(() => {
    if (selectedFolderId) loadShortcuts(selectedFolderId);
  }, [selectedFolderId]);

  const loadShortcuts = async (folderId) => {
    try {
      setShortcuts(await getShortcutsByFolder(folderId));
    } catch (error) {
      console.error('Failed to load shortcuts:', error);
    }
  };

  const handleAddShortcut = async () => {
    if (!addForm.name.trim() || !addForm.url.trim()) return;
    try {
      await addShortcut({
        folderId: selectedFolderId,
        name: addForm.name.trim(),
        url: addForm.url.trim(),
        order: shortcuts.length
      });
      setShowAddShortcut(false);
      setAddForm({ name: '', url: '' });
      loadShortcuts(selectedFolderId);
    } catch (error) {
      console.error('Failed to add shortcut:', error);
    }
  };

  const filteredShortcuts = shortcuts.filter(s =>
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.url.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const selectedFolder = folders.find(f => f.id === selectedFolderId);

  if (loading) {
    return <div className="loading-screen">Loading...</div>;
  }

  const showSidebar = activeTab === 'folders';

  return (
    <div className="app-container">
      <div className="bg-blobs">
        <div className="bg-blob bg-blob-blue" />
        <div className="bg-blob bg-blob-purple" />
      </div>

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

      <div className="main-content">
        {/* Top toolbar */}
        <div className="main-toolbar">
          {showSidebar && (
            <button
              className="hamburger-btn"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              title="Toggle sidebar"
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
                <path d="M3 5a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM3 10a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM3 15a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" />
              </svg>
            </button>
          )}

          {/* Tab navigation */}
          <nav className="tab-nav">
            <button
              className={`tab-btn ${activeTab === 'home' ? 'active' : ''}`}
              onClick={() => setActiveTab('home')}
            >
              Home
            </button>
            <button
              className={`tab-btn ${activeTab === 'folders' ? 'active' : ''}`}
              onClick={() => setActiveTab('folders')}
            >
              Folders
            </button>
            <button
              className={`tab-btn ${activeTab === 'todo' ? 'active' : ''}`}
              onClick={() => setActiveTab('todo')}
            >
              To-Do
            </button>
          </nav>

          {/* Search — only on folders tab */}
          {showSidebar && (
            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search shortcuts..."
            />
          )}

          {/* Settings gear — always visible */}
          <button className="settings-icon-btn" onClick={() => setShowSettings(true)} title="Settings">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
            </svg>
          </button>
        </div>

        {/* Tab content */}
        {activeTab === 'home' && <HomeTab />}
        {activeTab === 'todo' && <TodoTab />}

        {activeTab === 'folders' && (
          <div className="main-body">
            {selectedFolder && (
              <>
                <div className="folder-header">
                  <h1>{selectedFolder.name}</h1>
                  <span className="shortcut-count">{filteredShortcuts.length} shortcuts</span>
                </div>
                <ShortcutGrid
                  shortcuts={filteredShortcuts}
                  onRefresh={() => loadShortcuts(selectedFolderId)}
                />
              </>
            )}

            {/* Floating Add button */}
            <button
              className="fab-add"
              onClick={() => { setAddForm({ name: '', url: '' }); setShowAddShortcut(true); }}
              title="Add shortcut to this folder"
            >
              +
            </button>

            {/* Quick-add modal */}
            {showAddShortcut && (
              <>
                <div className="edit-modal-overlay" onClick={() => setShowAddShortcut(false)} />
                <div className="edit-modal">
                  <div className="edit-modal-header">
                    <h3>Add shortcut to {selectedFolder?.name}</h3>
                  </div>
                  <div className="edit-modal-body">
                    <div className="edit-form-group">
                      <label>Name</label>
                      <input
                        type="text"
                        value={addForm.name}
                        onChange={e => setAddForm(f => ({ ...f, name: e.target.value }))}
                        placeholder="e.g. Gmail"
                        autoFocus
                      />
                    </div>
                    <div className="edit-form-group">
                      <label>URL</label>
                      <input
                        type="url"
                        value={addForm.url}
                        onChange={e => setAddForm(f => ({ ...f, url: e.target.value }))}
                        placeholder="https://example.com"
                        onKeyDown={e => e.key === 'Enter' && handleAddShortcut()}
                      />
                    </div>
                  </div>
                  <div className="edit-modal-footer">
                    <button className="edit-btn-cancel" onClick={() => setShowAddShortcut(false)}>Cancel</button>
                    <button className="edit-btn-save" onClick={handleAddShortcut}>Add</button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {showSettings && (
        <SettingsModal
          folders={folders}
          onClose={() => setShowSettings(false)}
          onFoldersChange={(newFolders) => {
            setFolders(newFolders);
            if (newFolders.length > 0 && !newFolders.find(f => f.id === selectedFolderId)) {
              setSelectedFolderId(newFolders[0].id);
            }
          }}
          onShortcutsChange={() => loadShortcuts(selectedFolderId)}
        />
      )}
    </div>
  );
}
