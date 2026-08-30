import React, { useState, useRef } from 'react';
import { addFolder, updateFolder, deleteFolder, addShortcut, updateShortcut, deleteShortcut, exportAllData, importAllData, getFolders } from '../db/index';
import '../styles/SettingsModal.css';

export default function SettingsModal({ folders, onClose, onFoldersChange, onShortcutsChange }) {
  const [activeTab, setActiveTab] = useState('add-folder');
  const [formData, setFormData] = useState({
    folderName: '',
    folderColor: '#3b82f6',
    shortcutName: '',
    shortcutUrl: '',
    shortcutFolderId: folders[0]?.id || '',
    editingFolderId: null,
    editingShortcutId: null
  });
  const [backupStatus, setBackupStatus] = useState(null);
  const importInputRef = useRef(null);

  const FOLDER_COLORS = ['#3b82f6', '#8b5cf6', '#ec4899', '#f97316', '#10b981', '#f59e0b'];

  const handleAddFolder = async (e) => {
    e.preventDefault();
    if (!formData.folderName.trim()) return;

    try {
      await addFolder({
        id: Date.now().toString(),
        name: formData.folderName,
        color: formData.folderColor,
        order: folders.length + 1,
        createdAt: new Date().toISOString()
      });

      const { getFolders } = await import('../db/index');
      const updatedFolders = await getFolders();
      onFoldersChange(updatedFolders);
      setFormData({ ...formData, folderName: '', shortcutFolderId: updatedFolders[0]?.id || '' });
    } catch (error) {
      console.error('Failed to add folder:', error);
    }
  };

  const handleUpdateFolder = async (e) => {
    e.preventDefault();
    if (!formData.folderName.trim() || !formData.editingFolderId) return;

    try {
      await updateFolder(formData.editingFolderId, {
        name: formData.folderName,
        color: formData.folderColor
      });

      const { getFolders } = await import('../db/index');
      const updatedFolders = await getFolders();
      onFoldersChange(updatedFolders);
      setFormData({ ...formData, folderName: '', editingFolderId: null });
    } catch (error) {
      console.error('Failed to update folder:', error);
    }
  };

  const handleDeleteFolder = async (folderId) => {
    if (!confirm('Delete this folder and all its shortcuts?')) return;

    try {
      await deleteFolder(folderId);
      const { getFolders } = await import('../db/index');
      const updatedFolders = await getFolders();
      onFoldersChange(updatedFolders);
      onShortcutsChange();
    } catch (error) {
      console.error('Failed to delete folder:', error);
    }
  };

  const handleAddShortcut = async (e) => {
    e.preventDefault();
    if (!formData.shortcutName.trim() || !formData.shortcutUrl.trim()) return;

    try {
      await addShortcut({
        id: Date.now().toString(),
        folderId: formData.shortcutFolderId,
        name: formData.shortcutName,
        url: formData.shortcutUrl,
        createdAt: new Date().toISOString()
      });

      onShortcutsChange();
      setFormData({ ...formData, shortcutName: '', shortcutUrl: '' });
    } catch (error) {
      console.error('Failed to add shortcut:', error);
    }
  };

  const handleDeleteShortcut = async (shortcutId) => {
    if (!confirm('Delete this shortcut?')) return;

    try {
      await deleteShortcut(shortcutId);
      onShortcutsChange();
    } catch (error) {
      console.error('Failed to delete shortcut:', error);
    }
  };

  const handleExport = async () => {
    try {
      const data = await exportAllData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const date = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `custom-chrome-tab-backup-${date}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupStatus({ type: 'success', message: 'Backup downloaded.' });
    } catch (error) {
      console.error('Failed to export data:', error);
      setBackupStatus({ type: 'error', message: 'Export failed. See console for details.' });
    }
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const data = JSON.parse(text);

      if (!confirm('Import this backup? Folders, shortcuts, pinned shortcuts, and to-dos from the file will be added to what you already have (matching IDs will be overwritten).')) {
        return;
      }

      await importAllData(data);
      const updatedFolders = await getFolders();
      onFoldersChange(updatedFolders);
      onShortcutsChange();
      setBackupStatus({ type: 'success', message: 'Backup imported successfully.' });
    } catch (error) {
      console.error('Failed to import data:', error);
      setBackupStatus({ type: 'error', message: 'Import failed — the file may not be a valid backup.' });
    }
  };

  return (
    <>
      <div className="modal-overlay" onClick={onClose} />
      <div className="settings-modal">
        <div className="modal-header">
          <h2>Settings</h2>
          <button className="modal-close" onClick={onClose} title="Close">✕</button>
        </div>

        <div className="modal-tabs">
          <button
            className={`tab-btn ${activeTab === 'add-folder' ? 'active' : ''}`}
            onClick={() => setActiveTab('add-folder')}
          >
            Add Folder
          </button>
          <button
            className={`tab-btn ${activeTab === 'manage-folders' ? 'active' : ''}`}
            onClick={() => setActiveTab('manage-folders')}
          >
            Manage Folders
          </button>
          <button
            className={`tab-btn ${activeTab === 'add-shortcut' ? 'active' : ''}`}
            onClick={() => setActiveTab('add-shortcut')}
          >
            Add Shortcut
          </button>
          <button
            className={`tab-btn ${activeTab === 'backup' ? 'active' : ''}`}
            onClick={() => setActiveTab('backup')}
          >
            Backup
          </button>
        </div>

        <div className="modal-content">
          {activeTab === 'add-folder' && (
            <form onSubmit={handleAddFolder}>
              <div className="form-group">
                <label>Folder Name</label>
                <input
                  type="text"
                  placeholder="e.g., Productivity"
                  value={formData.folderName}
                  onChange={(e) => setFormData({ ...formData, folderName: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Color</label>
                <div className="color-picker">
                  {FOLDER_COLORS.map(color => (
                    <button
                      key={color}
                      type="button"
                      className={`color-option ${formData.folderColor === color ? 'selected' : ''}`}
                      style={{ backgroundColor: color }}
                      onClick={() => setFormData({ ...formData, folderColor: color })}
                      title={color}
                    />
                  ))}
                </div>
              </div>
              <button type="submit" className="form-btn">Add Folder</button>
            </form>
          )}

          {activeTab === 'manage-folders' && (
            <div className="folder-list-manage">
              {folders.map(folder => (
                <div key={folder.id} className="folder-item-manage">
                  <div className="folder-item-info">
                    <span className="folder-color-badge" style={{ backgroundColor: folder.color }} />
                    <span className="folder-item-name">{folder.name}</span>
                  </div>
                  <div className="folder-item-actions">
                    <button
                      className="btn-edit"
                      onClick={() => {
                        setFormData({
                          ...formData,
                          folderName: folder.name,
                          folderColor: folder.color,
                          editingFolderId: folder.id
                        });
                        setActiveTab('add-folder');
                      }}
                    >
                      Edit
                    </button>
                    <button
                      className="btn-delete"
                      onClick={() => handleDeleteFolder(folder.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'add-shortcut' && (
            <form onSubmit={handleAddShortcut}>
              <div className="form-group">
                <label>Folder</label>
                <select
                  value={formData.shortcutFolderId}
                  onChange={(e) => setFormData({ ...formData, shortcutFolderId: e.target.value })}
                >
                  {folders.map(folder => (
                    <option key={folder.id} value={folder.id}>
                      {folder.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Shortcut Name</label>
                <input
                  type="text"
                  placeholder="e.g., Gmail"
                  value={formData.shortcutName}
                  onChange={(e) => setFormData({ ...formData, shortcutName: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>URL</label>
                <input
                  type="url"
                  placeholder="https://example.com"
                  value={formData.shortcutUrl}
                  onChange={(e) => setFormData({ ...formData, shortcutUrl: e.target.value })}
                />
              </div>
              <button type="submit" className="form-btn">Add Shortcut</button>
            </form>
          )}

          {activeTab === 'backup' && (
            <div className="backup-panel">
              <p className="backup-description">
                Export all your folders, shortcuts, pinned shortcuts, and to-dos to a
                JSON file, or import a previous backup. Keep a backup somewhere safe —
                extension data can be lost if the extension is removed and re-added
                instead of reloaded.
              </p>

              <button type="button" className="form-btn" onClick={handleExport}>
                Export backup
              </button>

              <button
                type="button"
                className="form-btn form-btn-secondary"
                onClick={() => importInputRef.current?.click()}
              >
                Import backup
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                style={{ display: 'none' }}
              />

              {backupStatus && (
                <p className={`backup-status backup-status-${backupStatus.type}`}>
                  {backupStatus.message}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
