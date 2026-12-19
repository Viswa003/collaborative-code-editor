import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { KeyIcon, LockIcon, ShieldIcon } from '../common/Icons';

export function SecurityModal({ room, onSaveSettings, onClose }) {
  const [waitingRoomEnabled, setWaitingRoomEnabled] = useState(Boolean(room?.waitingRoomEnabled));
  const [isLocked, setIsLocked] = useState(Boolean(room?.isLocked));
  const [passcode, setPasscode] = useState(room?.passcode || '');

  const handleSave = (e) => {
    e.preventDefault();
    onSaveSettings({
      waitingRoomEnabled,
      isLocked,
      passcode: passcode.trim(),
    });
    onClose();
  };

  return (
    <Modal
      title="Room Security"
      subtitle="Control who can join this room — just like Zoom meeting security."
      onClose={onClose}
      maxWidth={460}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={handleSave}>Save Settings</button>
        </>
      }
    >
      <form onSubmit={handleSave} className="security-form">
        <label className="security-toggle-card">
          <div className="security-toggle-info">
            <div className="security-toggle-title">
              <ShieldIcon size={15} style={{ color: 'var(--accent)' }} />
              <span>Enable Waiting Room</span>
            </div>
            <p>New teammates wait in a lobby until you click Admit.</p>
          </div>
          <input
            type="checkbox"
            checked={waitingRoomEnabled}
            onChange={(e) => setWaitingRoomEnabled(e.target.checked)}
          />
        </label>

        <label className="security-toggle-card">
          <div className="security-toggle-info">
            <div className="security-toggle-title">
              <LockIcon size={15} style={{ color: 'var(--warning)' }} />
              <span>Lock Room</span>
            </div>
            <p>Prevent any new guests from joining. Current members stay in.</p>
          </div>
          <input
            type="checkbox"
            checked={isLocked}
            onChange={(e) => setIsLocked(e.target.checked)}
          />
        </label>

        <div className="form-group" style={{ marginTop: 14, marginBottom: 0 }}>
          <label className="label" htmlFor="security-passcode" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <KeyIcon size={13} />
            Room Passcode (optional)
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              id="security-passcode"
              type="text"
              className="input mono"
              placeholder="Leave blank for no passcode"
              maxLength={20}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
            />
            {passcode && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setPasscode('')}
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
}
