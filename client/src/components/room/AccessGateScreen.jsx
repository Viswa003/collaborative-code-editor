import React, { useState } from 'react';
import {
  ArrowLeftIcon,
  CodeLogoIcon,
  KeyIcon,
  LockIcon,
  ShieldIcon,
  UsersIcon,
} from '../common/Icons';

export function AccessGateScreen({
  gate,
  username,
  onSubmitPasscode,
  onLeave,
}) {
  const [passcode, setPasscode] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!passcode.trim()) return;
    onSubmitPasscode?.(passcode.trim());
  };

  return (
    <div className="gate-screen">
      <div className="gate-card">
        <div className="gate-brand">
          <div className="brand-mark">
            <CodeLogoIcon size={18} />
          </div>
          <span>CoCoEd</span>
        </div>

        {gate.status === 'waiting' && (
          <>
            <div className="gate-pulse-ring">
              <div className="gate-pulse-core">
                <UsersIcon size={26} />
              </div>
            </div>
            <h2 className="gate-title">Waiting Room</h2>
            <p className="gate-subtitle">
              Please wait, the host will let you in soon.
            </p>
            <div className="gate-meta-box">
              <div className="gate-meta-row">
                <span>Room</span>
                <strong>{gate.roomName || gate.roomId}</strong>
              </div>
              <div className="gate-meta-row">
                <span>Room Code</span>
                <strong className="mono">{gate.roomId}</strong>
              </div>
              <div className="gate-meta-row">
                <span>Joining as</span>
                <strong>{username}</strong>
              </div>
              <div className="gate-meta-row">
                <span>Host</span>
                <strong>
                  <span
                    className={`status-dot ${gate.hostOnline ? 'connected' : 'connecting'}`}
                    style={{ display: 'inline-block', marginRight: 6 }}
                  />
                  {gate.owner || 'Host'} {gate.hostOnline ? '(in room)' : '(away)'}
                </strong>
              </div>
            </div>
            <button className="btn btn-secondary gate-leave-btn" onClick={onLeave}>
              <ArrowLeftIcon size={14} />
              Leave Waiting Room
            </button>
          </>
        )}

        {gate.status === 'passcode_required' && (
          <>
            <div className="gate-icon-badge">
              <KeyIcon size={24} />
            </div>
            <h2 className="gate-title">Enter Room Passcode</h2>
            <p className="gate-subtitle">
              <strong>{gate.roomName || gate.roomId}</strong> is protected with a passcode.
            </p>

            <form onSubmit={handleSubmit} className="gate-form">
              <input
                type="password"
                className="input mono"
                placeholder="Enter passcode..."
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                autoFocus
                required
              />
              {gate.wrongPasscode && (
                <div className="auth-error" style={{ marginBottom: 0, marginTop: 8 }}>
                  {gate.message || 'Incorrect passcode.'}
                </div>
              )}
              <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: 12 }}>
                Join Room
              </button>
            </form>

            <button className="btn btn-ghost gate-leave-btn" onClick={onLeave}>
              <ArrowLeftIcon size={14} />
              Back to Rooms
            </button>
          </>
        )}

        {(gate.status === 'locked' || gate.status === 'denied' || gate.status === 'kicked') && (
          <>
            <div className="gate-icon-badge danger">
              {gate.status === 'locked' ? <LockIcon size={24} /> : <ShieldIcon size={24} />}
            </div>
            <h2 className="gate-title">
              {gate.status === 'locked'
                ? 'Room is Locked'
                : gate.status === 'kicked'
                  ? 'Removed from Room'
                  : 'Request Declined'}
            </h2>
            <p className="gate-subtitle">
              {gate.message || 'You cannot join this room right now.'}
            </p>
            <button className="btn btn-primary gate-leave-btn" onClick={onLeave}>
              <ArrowLeftIcon size={14} />
              Back to Rooms
            </button>
          </>
        )}
      </div>
    </div>
  );
}
