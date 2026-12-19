import React, { useState } from 'react';
import { getLanguageInfo } from '../../config/languages';
import { DownloadIcon, EditIcon, PlusIcon, TrashIcon } from '../common/Icons';

export function FileExplorer({
  files,
  activeFileId,
  participants,
  onSelectFile,
  onCreateFile,
  onRenameFile,
  onDeleteFile,
  onDownloadFile,
}) {
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState('');

  const submitCreate = (e) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    onCreateFile(name);
    setNewName('');
    setCreating(false);
  };

  const startRename = (file, e) => {
    e.stopPropagation();
    setRenamingId(file.fileId);
    setRenameValue(file.name);
  };

  const submitRename = (e) => {
    e.preventDefault();
    const name = renameValue.trim();
    if (name && renamingId) {
      onRenameFile(renamingId, name);
    }
    setRenamingId(null);
  };

  return (
    <aside className="sidebar-left">
      <div className="panel-header">
        <span>Files ({files.length})</span>
        <div className="panel-header-actions">
          <button
            className="btn btn-ghost btn-icon-sm"
            onClick={onDownloadFile}
            title="Download active file"
          >
            <DownloadIcon size={13} />
          </button>
          <button
            className="btn btn-ghost btn-icon-sm"
            onClick={() => setCreating((v) => !v)}
            title="New file"
          >
            <PlusIcon size={14} />
          </button>
        </div>
      </div>

      {creating && (
        <form className="file-inline-form" onSubmit={submitCreate}>
          <input
            className="input file-inline-input"
            type="text"
            placeholder="utils.js"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            autoFocus
            onKeyDown={(e) => e.key === 'Escape' && setCreating(false)}
          />
          <button type="submit" className="btn btn-primary btn-sm">Add</button>
        </form>
      )}

      <div className="file-list">
        {files.map((file) => {
          const lang = getLanguageInfo(file.language);
          const isActive = file.fileId === activeFileId;
          const viewers = participants.filter((p) => p.activeFileId === file.fileId);

          if (renamingId === file.fileId) {
            return (
              <form key={file.fileId} className="file-inline-form" onSubmit={submitRename}>
                <input
                  className="input file-inline-input"
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  autoFocus
                  onBlur={() => setRenamingId(null)}
                  onKeyDown={(e) => e.key === 'Escape' && setRenamingId(null)}
                />
              </form>
            );
          }

          return (
            <div
              key={file.fileId}
              className={`file-item ${isActive ? 'active' : ''}`}
              onClick={() => onSelectFile(file.fileId)}
              title={file.name}
            >
              <span className="file-badge" style={{ color: lang.color }}>
                {lang.badge}
              </span>
              <span className="file-name">{file.name}</span>

              {viewers.length > 0 && (
                <span className="file-viewers" title={viewers.map((v) => v.username).join(', ')}>
                  {viewers.slice(0, 3).map((v) => (
                    <span
                      key={v.username}
                      className="file-viewer-dot"
                      style={{ background: v.color || '#6366f1' }}
                    />
                  ))}
                </span>
              )}

              <div className="file-actions">
                <button
                  className="btn btn-ghost btn-icon-sm"
                  onClick={(e) => startRename(file, e)}
                  title="Rename"
                >
                  <EditIcon size={12} />
                </button>
                {files.length > 1 && (
                  <button
                    className="btn btn-ghost btn-icon-sm"
                    style={{ color: 'var(--danger)' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteFile(file.fileId);
                    }}
                    title="Delete file"
                  >
                    <TrashIcon size={12} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
