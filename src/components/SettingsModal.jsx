import React, { useState } from 'react';
import { addFolder, updateFolder, deleteFolder, addShortcut, updateShortcut, deleteShortcut } from '../db/index';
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
        </div>
      </div>
    </>
  );
}
