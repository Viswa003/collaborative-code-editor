import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';
import socket from '../../services/socket';
import { LANGUAGES, getLanguageInfo } from '../../config/languages';
import { Modal } from '../common/Modal';
import {
  CheckIcon,
  CodeLogoIcon,
  CopyIcon,
  FileIcon,
  FolderIcon,
  GlobeIcon,
  LockIcon,
  LogOutIcon,
  MessageIcon,
  MoonIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  ShieldIcon,
  SunIcon,
  TrashIcon,
  UsersIcon,
} from '../common/Icons';
import '../../styles/dashboard.css';

function formatRelative(dateStr) {
  if (!dateStr) return 'just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

export function Dashboard() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [langFilter, setLangFilter] = useState('all');
  const [joinCode, setJoinCode] = useState('');
  const [copiedId, setCopiedId] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newLang, setNewLang] = useState('javascript');
  const [newPublic, setNewPublic] = useState(true);
  const [newWaitingRoom, setNewWaitingRoom] = useState(false);
  const [newPasscode, setNewPasscode] = useState('');
  const [creating, setCreating] = useState(false);

  const loadRooms = useCallback(async () => {
    try {
      const data = await api.rooms.list();
      setRooms(data.rooms || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load rooms');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadRooms();
    const handleRoomsChanged = () => {
      loadRooms();
    };
    socket.on('roomsChanged', handleRoomsChanged);
    return () => {
      socket.off('roomsChanged', handleRoomsChanged);
    };
  }, [loadRooms]);

  const filteredRooms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rooms.filter((r) => {
      if (langFilter !== 'all' && r.language !== langFilter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.roomId.toLowerCase().includes(q) ||
        (r.description || '').toLowerCase().includes(q) ||
        (r.owner || '').toLowerCase().includes(q)
      );
    });
  }, [rooms, search, langFilter]);

  const stats = useMemo(() => {
    const totalOnline = rooms.reduce((sum, r) => sum + (r.onlineCount || 0), 0);
    const ownedByMe = rooms.filter((r) => r.owner === user?.username).length;
    return {
      totalRooms: rooms.length,
      totalOnline,
      ownedByMe,
    };
  }, [rooms, user]);

  const handleCreateRoom = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const data = await api.rooms.create({
        name: newName.trim(),
        description: newDesc.trim(),
        language: newLang,
        isPublic: newPublic,
        waitingRoomEnabled: newWaitingRoom,
        passcode: newPasscode.trim(),
      });
      toast.success(`Room "${data.room.name}" created!`);
      setShowCreate(false);
      setNewName('');
      setNewDesc('');
      setNewWaitingRoom(false);
      setNewPasscode('');
      navigate(`/room/${data.room.roomId}`);
    } catch (err) {
      toast.error(err.message || 'Could not create room');
    } finally {
      setCreating(false);
    }
  };

  const handleJoinByCode = async (e) => {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (!code) return;
    try {
      await api.rooms.get(code);
      navigate(`/room/${code}`);
    } catch (err) {
      toast.error(err.message || `Room "${code}" not found`);
    }
  };

  const handleDeleteRoom = async (room) => {
    if (!window.confirm(`Delete room "${room.name}" (${room.roomId})? This cannot be undone.`)) {
      return;
    }
    try {
      await api.rooms.remove(room.roomId);
      setRooms((prev) => prev.filter((r) => r.roomId !== room.roomId));
      toast.success('Room deleted');
    } catch (err) {
      toast.error(err.message || 'Failed to delete room');
    }
  };

  const handleCopyCode = async (roomId) => {
    try {
      await navigator.clipboard.writeText(roomId);
      setCopiedId(roomId);
      toast.info(`Copied room code ${roomId}`);
      setTimeout(() => setCopiedId(''), 1800);
    } catch {
      toast.warning(`Room code: ${roomId}`);
    }
  };

  return (
    <div className="dashboard-page">
      <header className="dash-header">
        <div className="dash-brand">
          <div className="brand-mark">
            <CodeLogoIcon size={18} />
          </div>
          <span>CoCoEd</span>
        </div>

        <div className="dash-header-right">
          <button
            className="btn btn-ghost btn-icon"
            onClick={toggleTheme}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? <SunIcon size={16} /> : <MoonIcon size={16} />}
          </button>

          <div className="dash-user-pill">
            <span
              className="avatar"
              style={{ width: 24, height: 24, fontSize: 11, background: user?.color || '#6366f1' }}
            >
              {user?.username?.charAt(0)}
            </span>
            <span>{user?.username}</span>
          </div>

          <button className="btn btn-secondary btn-sm" onClick={logout}>
            <LogOutIcon size={14} />
            Logout
          </button>
        </div>
      </header>

      <main className="dash-main">
        <section className="dash-hero">
          <div>
            <h1>Welcome back, {user?.username}</h1>
            <p>Jump into an active workspace or spin up a new collaborative coding room.</p>
          </div>
          <div className="dash-actions">
            <button className="btn btn-secondary" onClick={loadRooms} title="Refresh rooms">
              <RefreshIcon size={15} />
              Refresh
            </button>
            <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
              <PlusIcon size={16} />
              New Room
            </button>
          </div>
        </section>

        <section className="dash-stats">
          <div className="stat-card">
            <div>
              <div className="stat-label">Available Rooms</div>
              <div className="stat-value">{stats.totalRooms}</div>
            </div>
            <div className="stat-icon">
              <FolderIcon size={18} />
            </div>
          </div>
          <div className="stat-card">
            <div>
              <div className="stat-label">Developers Online</div>
              <div className="stat-value">{stats.totalOnline}</div>
            </div>
            <div className="stat-icon" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
              <UsersIcon size={18} />
            </div>
          </div>
          <div className="stat-card">
            <div>
              <div className="stat-label">Rooms Created by You</div>
              <div className="stat-value">{stats.ownedByMe}</div>
            </div>
            <div className="stat-icon" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}>
              <CodeLogoIcon size={18} />
            </div>
          </div>
        </section>

        <section className="dash-toolbar">
          <div className="dash-search-wrap">
            <SearchIcon size={15} className="dash-search-icon" />
            <input
              type="text"
              className="input dash-search-input"
              placeholder="Search rooms by name, code, description, or owner..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="select dash-filter-select"
            value={langFilter}
            onChange={(e) => setLangFilter(e.target.value)}
            aria-label="Filter by language"
          >
            <option value="all">All Languages</option>
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>{l.label}</option>
            ))}
          </select>

          <form className="dash-join-inline" onSubmit={handleJoinByCode}>
            <input
              type="text"
              className="input dash-join-input"
              placeholder="CODE"
              maxLength={8}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            />
            <button type="submit" className="btn btn-secondary" disabled={!joinCode.trim()}>
              Join
            </button>
          </form>
        </section>

        {loading ? (
          <div className="empty-state">
            <div className="spinner" style={{ margin: '0 auto' }} />
            <p style={{ marginTop: 14, marginBottom: 0 }}>Loading workspaces...</p>
          </div>
        ) : filteredRooms.length === 0 ? (
          <div className="empty-state">
            <div className="brand-mark" style={{ margin: '0 auto' }}>
              <CodeLogoIcon size={19} />
            </div>
            <h3>{rooms.length === 0 ? 'No rooms yet' : 'No matching rooms'}</h3>
            <p>
              {rooms.length === 0
                ? 'Create your first collaborative coding room and invite teammates.'
                : 'Try adjusting your search query or language filter.'}
            </p>
            <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
              <PlusIcon size={16} />
              Create a Room
            </button>
          </div>
        ) : (
          <div className="rooms-grid">
            {filteredRooms.map((room) => {
              const lang = getLanguageInfo(room.language);
              const isOwner = room.owner === user?.username;
              return (
                <article key={room.roomId} className="room-card">
                  <div className="room-card-top">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span className="room-lang-badge" style={{ color: lang.color }}>
                        {lang.label}
                      </span>
                      {room.waitingRoomEnabled && (
                        <span className="badge" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }} title="Waiting room enabled">
                          <ShieldIcon size={10} />
                          Waiting
                        </span>
                      )}
                      {room.hasPasscode && (
                        <span className="badge" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }} title="Passcode protected">
                          <LockIcon size={10} />
                          Passcode
                        </span>
                      )}
                      {room.isLocked && (
                        <span className="badge" style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }} title="Room locked">
                          Locked
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      className="room-code-btn"
                      onClick={() => handleCopyCode(room.roomId)}
                      title="Copy room code"
                    >
                      {room.roomId}
                      {copiedId === room.roomId ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
                    </button>
                  </div>

                  <h3 className="room-card-title">
                    {room.isPublic ? (
                      <GlobeIcon size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                    ) : (
                      <LockIcon size={14} style={{ color: 'var(--warning)', flexShrink: 0 }} />
                    )}
                    {room.name}
                  </h3>
                  <p className="room-card-desc">
                    {room.description || 'Collaborative workspace ready for real-time coding.'}
                  </p>

                  <div className="room-card-meta">
                    <span>
                      {room.onlineCount > 0 ? <span className="live-dot" /> : <UsersIcon size={13} />}
                      {room.onlineCount} online
                    </span>
                    <span>
                      <FileIcon size={13} />
                      {room.fileCount} {room.fileCount === 1 ? 'file' : 'files'}
                    </span>
                    <span>
                      <MessageIcon size={13} />
                      {room.messageCount || 0}
                    </span>
                  </div>

                  <div className="room-card-footer">
                    <span className="room-owner">
                      {room.owner ? `by ${room.owner} · ` : ''}{formatRelative(room.updatedAt)}
                    </span>
                    <div className="room-card-btns">
                      {isOwner && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon-sm"
                          style={{ color: 'var(--danger)' }}
                          onClick={() => handleDeleteRoom(room)}
                          title="Delete room"
                        >
                          <TrashIcon size={14} />
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => navigate(`/room/${room.roomId}`)}
                      >
                        Open
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {showCreate && (
        <Modal
          title="Create a new room"
          subtitle="Start a fresh collaborative coding session with starter code."
          onClose={() => setShowCreate(false)}
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => setShowCreate(false)}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={handleCreateRoom}
                disabled={creating || !newName.trim()}
              >
                {creating ? 'Creating...' : 'Create Room'}
              </button>
            </>
          }
        >
          <form onSubmit={handleCreateRoom}>
            <div className="form-group">
              <label className="label" htmlFor="room-name">Room Name</label>
              <input
                id="room-name"
                className="input"
                type="text"
                placeholder="e.g. API Refactor Pair Session"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                maxLength={60}
                autoFocus
                required
              />
            </div>

            <div className="form-group">
              <label className="label" htmlFor="room-desc">Description (optional)</label>
              <textarea
                id="room-desc"
                className="textarea"
                rows={2}
                placeholder="What are you building or debugging together?"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                maxLength={200}
              />
            </div>

            <div className="form-group">
              <label className="label" htmlFor="room-lang">Primary Language</label>
              <select
                id="room-lang"
                className="select"
                value={newLang}
                onChange={(e) => setNewLang(e.target.value)}
              >
                {LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id}>{l.label}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="label" htmlFor="room-passcode">Passcode (optional, like Zoom)</label>
              <input
                id="room-passcode"
                className="input mono"
                type="text"
                placeholder="Leave blank for open entry"
                value={newPasscode}
                onChange={(e) => setNewPasscode(e.target.value)}
                maxLength={20}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={newWaitingRoom}
                  onChange={(e) => setNewWaitingRoom(e.target.checked)}
                />
                <span>Enable Waiting Room (approve guests before they enter)</span>
              </label>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={newPublic}
                  onChange={(e) => setNewPublic(e.target.checked)}
                />
                <span>Visible in public lobby (anyone signed in can request to join)</span>
              </label>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
