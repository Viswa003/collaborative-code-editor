import React, { useState } from 'react';
import {
  ArrowLeftIcon,
  CheckIcon,
  CodeLogoIcon,
  CopyIcon,
  HistoryIcon,
  LockIcon,
  MessageIcon,
  MoonIcon,
  PlayIcon,
  ShareIcon,
  ShieldIcon,
  SidebarIcon,
  SunIcon,
} from '../common/Icons';

export function RoomHeader({
  room,
  isHost,
  participants,
  waitingCount = 0,
  connectionStatus,
  saveStatus,
  theme,
  onToggleTheme,
  onRun,
  runDisabled,
  onOpenSecurity,
  onOpenHistory,
  onOpenInvite,
  onLeave,
  showLeft,
  onToggleLeft,
  showRight,
  onToggleRight,
  unreadCount,
}) {
  const [copied, setCopied] = useState(false);

  const handleCopyCode = async () => {
    if (!room?.roomId) return;
    try {
      await navigator.clipboard.writeText(room.roomId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const saveLabel =
    saveStatus === 'saving'
      ? 'Saving...'
      : saveStatus === 'error'
        ? 'Save error'
        : 'Saved';

  const statusText =
    connectionStatus === 'connected'
      ? 'Live'
      : connectionStatus === 'connecting'
        ? 'Reconnecting'
        : 'Offline';

  return (
    <header className="room-header">
      <div className="room-header-left">
        <button className="btn btn-ghost btn-icon-sm" onClick={onLeave} title="Back to rooms">
          <ArrowLeftIcon size={16} />
        </button>

        <button
          className={`btn btn-icon-sm ${showLeft ? 'btn-secondary' : 'btn-ghost'}`}
          onClick={onToggleLeft}
          title="Toggle file explorer"
        >
          <SidebarIcon size={15} />
        </button>

        <div className="brand-mark hide-sm" style={{ width: 28, height: 28, borderRadius: 8 }}>
          <CodeLogoIcon size={15} />
        </div>

        <div className="room-header-title-wrap">
          <h1 className="room-title">{room?.name || 'Loading...'}</h1>
          {room?.isLocked && (
            <span className="badge" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }} title="Room is locked">
              <LockIcon size={10} />
              Locked
            </span>
          )}
          {room?.roomId && (
            <button className="room-code-pill" onClick={handleCopyCode} title="Click to copy room code">
              {room.roomId}
              {copied ? <CheckIcon size={11} /> : <CopyIcon size={11} />}
            </button>
          )}
        </div>
      </div>

      <div className="room-header-center hide-md">
        <div className="status-pill" title={`Socket status: ${statusText}`}>
          <span className={`status-dot ${connectionStatus}`} />
          <span>{statusText}</span>
        </div>
        <div className="status-pill">
          <span>{saveLabel}</span>
        </div>
      </div>

      <div className="room-header-right">
        <div className="avatar-stack hide-sm" title={`${participants.length} online`}>
          {participants.slice(0, 4).map((p) => (
            <span
              key={p.username}
              className="avatar"
              style={{ width: 25, height: 25, fontSize: 10, background: p.color || '#6366f1' }}
              title={p.username}
            >
              {p.username.charAt(0)}
            </span>
          ))}
          {participants.length > 4 && (
            <span
              className="avatar"
              style={{ width: 25, height: 25, fontSize: 10, background: 'var(--bg-surface-hover)', color: 'var(--text-primary)' }}
            >
              +{participants.length - 4}
            </span>
          )}
        </div>

        <button
          className="btn btn-success btn-sm"
          onClick={onRun}
          disabled={runDisabled}
          title="Run code (Ctrl+Enter)"
        >
          <PlayIcon size={12} />
          <span className="hide-sm">Run</span>
        </button>

        {isHost && (
          <button
            className="btn btn-secondary btn-sm"
            onClick={onOpenSecurity}
            title="Security: Waiting Room, Lock & Passcode"
          >
            <ShieldIcon size={14} style={{ color: room?.waitingRoomEnabled || room?.isLocked || room?.hasPasscode ? 'var(--accent)' : undefined }} />
            <span className="hide-md">Security</span>
          </button>
        )}

        <button className="btn btn-secondary btn-sm" onClick={onOpenHistory} title="Version snapshots (Ctrl+S)">
          <HistoryIcon size={14} />
          <span className="hide-md">History</span>
        </button>

        <button className="btn btn-primary btn-sm" onClick={onOpenInvite} title="Invite teammates">
          <ShareIcon size={13} />
          <span className="hide-sm">Invite</span>
        </button>

        <div className="header-divider hide-sm" />

        <button
          className="btn btn-ghost btn-icon-sm"
          onClick={onToggleTheme}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
        >
          {theme === 'dark' ? <SunIcon size={15} /> : <MoonIcon size={15} />}
        </button>

        <button
          className={`btn btn-icon-sm ${showRight ? 'btn-secondary' : 'btn-ghost'}`}
          onClick={onToggleRight}
          title="Toggle chat & participants"
          style={{ position: 'relative' }}
        >
          <MessageIcon size={15} />
          {(waitingCount > 0 || (!showRight && unreadCount > 0)) && (
            <span
              className="unread-badge"
              style={{
                position: 'absolute',
                top: -4,
                right: -4,
                minWidth: 15,
                height: 15,
                fontSize: 9,
                background: waitingCount > 0 ? 'var(--warning)' : 'var(--accent)',
              }}
            >
              {waitingCount > 0 ? waitingCount : unreadCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
