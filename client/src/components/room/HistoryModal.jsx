import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { HistoryIcon, SaveIcon } from '../common/Icons';

export function HistoryModal({ snapshots, onCreateSnapshot, onRestoreSnapshot, onClose }) {
  const [label, setLabel] = useState('');

  const handleCreate = (e) => {
    e.preventDefault();
    onCreateSnapshot(label.trim());
    setLabel('');
  };

  return (
    <Modal
      title="Version Snapshots"
      subtitle="Save checkpoints of all room files and restore anytime."
      onClose={onClose}
      maxWidth={540}
      footer={
        <button className="btn btn-secondary" onClick={onClose}>Close</button>
      }
    >
      <form className="snapshot-create-row" onSubmit={handleCreate}>
        <input
          className="input"
          type="text"
          placeholder="Snapshot label (e.g. Working auth logic)"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          maxLength={80}
        />
        <button type="submit" className="btn btn-primary">
          <SaveIcon size={14} />
          Save
        </button>
      </form>

      {snapshots.length === 0 ? (
        <div className="empty-state" style={{ padding: '32px 20px' }}>
          <HistoryIcon size={24} style={{ color: 'var(--text-muted)' }} />
          <p style={{ margin: '10px 0 0' }}>No snapshots saved yet. Press Ctrl+S or click Save above.</p>
        </div>
      ) : (
        <div className="snapshot-list">
          {snapshots.map((snap) => (
            <div key={snap.snapshotId} className="snapshot-item">
              <div>
                <div className="snapshot-title">{snap.label}</div>
                <div className="snapshot-meta">
                  Saved by <strong>{snap.createdBy}</strong> · {snap.files?.length || 0} files ·{' '}
                  {new Date(snap.createdAt).toLocaleString()}
                </div>
              </div>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  if (window.confirm(`Restore snapshot "${snap.label}" for everyone in this room?`)) {
                    onRestoreSnapshot(snap.snapshotId);
                    onClose();
                  }
                }}
              >
                Restore
              </button>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
