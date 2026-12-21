import React from 'react';
import { CrownIcon, UserMinusIcon } from '../common/Icons';

export function ParticipantsPanel({
  participants,
  waitingList = [],
  owner,
  currentUsername,
  files,
  typingUsers,
  onAdmitUser,
  onDenyUser,
  onAdmitAll,
  onKickUser,
}) {
  const isHost = currentUsername === owner;
  const getFileName = (fileId) => files.find((f) => f.fileId === fileId)?.name || 'main';

  return (
    <div className="participants-panel">
      {/* Zoom-style Waiting Room section for Host */}
      {isHost && waitingList.length > 0 && (
        <div className="waiting-section">
          <div className="waiting-section-header">
            <span>Waiting Room ({waitingList.length})</span>
            {waitingList.length > 1 && (
              <button className="btn btn-primary btn-sm" onClick={onAdmitAll} style={{ padding: '2px 8px', fontSize: 11 }}>
                Admit all
              </button>
            )}
          </div>
          {waitingList.map((guest) => (
            <div key={guest.socketId} className="waiting-card">
              <div className="waiting-card-top">
                <span
                  className="avatar"
                  style={{ width: 28, height: 28, fontSize: 12, background: guest.color || '#6366f1' }}
                >
                  {guest.username.charAt(0)}
                </span>
                <div className="participant-info">
                  <div className="participant-name">{guest.username}</div>
                  <div className="participant-sub">Waiting to join</div>
                </div>
              </div>
              <div className="waiting-card-actions">
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => onAdmitUser?.(guest.socketId)}
                >
                  Admit
                </button>
                <button
                  className="btn btn-danger btn-sm"
                  onClick={() => onDenyUser?.(guest.socketId)}
                >
                  Deny
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="section-mini-label">
        In Room ({participants.length})
      </div>

      {participants.length === 0 ? (
        <div className="chat-system">Connecting to room...</div>
      ) : (
        participants.map((p) => {
          const isMe = p.username === currentUsername;
          const isOwner = p.username === owner;
          const isTyping = typingUsers.some((t) => t.username === p.username && t.target === 'editor');

          return (
            <div key={p.username} className="participant-card">
              <span
                className="avatar"
                style={{ width: 32, height: 32, fontSize: 13, background: p.color || '#6366f1' }}
              >
                {p.username.charAt(0)}
              </span>
              <div className="participant-info">
                <div className="participant-name">
                  <span>{p.username}</span>
                  {isMe && (
                    <span className="badge" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
                      You
                    </span>
                  )}
                  {isOwner && (
                    <span title="Room Host" style={{ color: 'var(--warning)', display: 'inline-flex' }}>
                      <CrownIcon size={13} />
                    </span>
                  )}
                </div>
                <div className="participant-sub">
                  {isTyping ? 'Editing now...' : `Viewing ${getFileName(p.activeFileId)}`}
                </div>
              </div>

              {isHost && !isMe ? (
                <button
                  className="btn btn-ghost btn-icon-sm"
                  style={{ color: 'var(--danger)' }}
                  title={`Remove ${p.username}`}
                  onClick={() => {
                    if (window.confirm(`Remove ${p.username} from the room?`)) {
                      onKickUser?.(p.username);
                    }
                  }}
                >
                  <UserMinusIcon size={14} />
                </button>
              ) : (
                <span className="live-dot" title="Online" />
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
