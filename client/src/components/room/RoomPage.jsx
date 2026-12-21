import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import socket, { ensureSocketConnected } from '../../services/socket';
import { getLanguageInfo, inferLanguageFromName } from '../../config/languages';
import { RoomHeader } from './RoomHeader';
import { FileExplorer } from './FileExplorer';
import { CodeEditorPane } from './CodeEditorPane';
import { OutputPanel } from './OutputPanel';
import { ChatPanel } from './ChatPanel';
import { ParticipantsPanel } from './ParticipantsPanel';
import { HistoryModal } from './HistoryModal';
import { InviteModal } from './InviteModal';
import { SecurityModal } from './SecurityModal';
import { AccessGateScreen } from './AccessGateScreen';
import { MessageIcon, UsersIcon } from '../common/Icons';
import '../../styles/room.css';

function buildJsSandboxDoc(code, runId) {
  const safeCode = JSON.stringify(code);
  return `<!DOCTYPE html>
<html><body><script>
(function() {
  const runId = ${JSON.stringify(runId)};
  const send = (level, text) => parent.postMessage({ source: 'coled-runner', runId, level, text }, '*');
  const fmt = (val) => {
    if (typeof val === 'string') return val;
    if (val === undefined) return 'undefined';
    if (val === null) return 'null';
    if (val instanceof Error) return val.stack || val.message;
    try { return JSON.stringify(val, null, 2); } catch { return String(val); }
  };
  ['log', 'warn', 'error', 'info'].forEach((level) => {
    const orig = console[level];
    console[level] = (...args) => {
      send(level === 'info' ? 'log' : level, args.map(fmt).join(' '));
      orig && orig.apply(console, args);
    };
  });
  const start = performance.now();
  try {
    const fn = new Function(${safeCode});
    const result = fn();
    if (result !== undefined) send('log', '↳ ' + fmt(result));
  } catch (err) {
    send('error', err && err.stack ? err.stack : String(err));
  }
  const elapsed = Math.round((performance.now() - start) * 100) / 100;
  parent.postMessage({ source: 'coled-runner-done', runId, elapsed }, '*');
})();
</script></body></html>`;
}

function buildHtmlPreviewDoc(activeFile, files) {
  const cssContent = files
    .filter((f) => f.language === 'css' && f.fileId !== activeFile.fileId)
    .map((f) => f.content)
    .join('\n');

  const jsContent = files
    .filter((f) => f.language === 'javascript' && f.fileId !== activeFile.fileId)
    .map((f) => f.content)
    .join('\n');

  if (activeFile.language === 'css') {
    const htmlFile = files.find((f) => f.language === 'html');
    const body = htmlFile?.content || '<h1>CSS Preview</h1><p>Add an HTML file to preview your styles.</p>';
    return `<style>${activeFile.content}</style>${body}`;
  }

  let doc = activeFile.content || '';
  if (cssContent && !doc.includes(cssContent)) {
    doc = doc.includes('</head>')
      ? doc.replace('</head>', `<style>${cssContent}</style></head>`)
      : `<style>${cssContent}</style>${doc}`;
  }
  if (jsContent && doc.includes('</body>') && !doc.includes(jsContent)) {
    doc = doc.replace('</body>', `<script>${jsContent}</script></body>`);
  }
  return doc;
}

export function RoomPage() {
  const { roomId: rawRoomId } = useParams();
  const roomId = (rawRoomId || '').toUpperCase();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [accessGate, setAccessGate] = useState(null); // { status: 'waiting'|'passcode_required'|'locked'|'denied'|'kicked', ... }
  const [room, setRoom] = useState(null);
  const [files, setFiles] = useState([]);
  const [activeFileId, setActiveFileId] = useState('');
  const [messages, setMessages] = useState([]);
  const [snapshots, setSnapshots] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [waitingList, setWaitingList] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState('connecting');
  const [saveStatus, setSaveStatus] = useState('saved');

  // Ephemeral presence
  const [typingMap, setTypingMap] = useState({});
  const [remoteCursors, setRemoteCursors] = useState({});
  const [cursorPos, setCursorPos] = useState({ row: 1, column: 1 });

  // Editor preferences
  const [editorTheme, setEditorTheme] = useState(
    () => localStorage.getItem('coled-editor-theme') || (theme === 'dark' ? 'one_dark' : 'github')
  );
  const [fontSize, setFontSize] = useState(
    () => Number(localStorage.getItem('coled-font-size')) || 14
  );
  const [wordWrap, setWordWrap] = useState(false);

  // Panels & modals
  const [showLeft, setShowLeft] = useState(() => window.innerWidth > 900);
  const [showRight, setShowRight] = useState(() => window.innerWidth > 780);
  const [rightTab, setRightTab] = useState('chat');
  const [unreadCount, setUnreadCount] = useState(0);
  const [showHistory, setShowHistory] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [showSecurity, setShowSecurity] = useState(false);

  // Output / Runner
  const [showOutput, setShowOutput] = useState(false);
  const [outputMode, setOutputMode] = useState('console');
  const [logs, setLogs] = useState([]);
  const [executionTime, setExecutionTime] = useState(null);
  const [previewDoc, setPreviewDoc] = useState('');
  const runnerIframeRef = useRef(null);
  const activeRunIdRef = useRef('');

  const editorTypingTimerRef = useRef(null);
  const activeFileIdRef = useRef(activeFileId);
  const rightTabRef = useRef(rightTab);
  const showRightRef = useRef(showRight);
  const lastPasscodeRef = useRef('');

  useEffect(() => { activeFileIdRef.current = activeFileId; }, [activeFileId]);
  useEffect(() => { rightTabRef.current = rightTab; }, [rightTab]);
  useEffect(() => { showRightRef.current = showRight; }, [showRight]);

  // Keep Ace editor theme harmonious with app Dark/Light mode
  const handleToggleAppTheme = useCallback(() => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    toggleTheme();
    const lightThemes = ['github', 'chrome'];
    if (nextTheme === 'light' && !lightThemes.includes(editorTheme)) {
      setEditorTheme('github');
    } else if (nextTheme === 'dark' && lightThemes.includes(editorTheme)) {
      setEditorTheme('one_dark');
    }
  }, [theme, toggleTheme, editorTheme]);

  // Persist editor prefs
  useEffect(() => {
    localStorage.setItem('coled-editor-theme', editorTheme);
  }, [editorTheme]);
  useEffect(() => {
    localStorage.setItem('coled-font-size', String(fontSize));
  }, [fontSize]);

  // Sandbox runner message listener
  useEffect(() => {
    const onMessage = (event) => {
      const data = event.data;
      if (!data || data.runId !== activeRunIdRef.current) return;
      if (data.source === 'coled-runner') {
        setLogs((prev) => [...prev, { level: data.level, text: data.text }]);
      } else if (data.source === 'coled-runner-done') {
        setExecutionTime(data.elapsed);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const attemptJoin = useCallback((passcode = '') => {
    lastPasscodeRef.current = passcode;
    socket.emit('joinRoom', {
      roomId,
      username: user?.username,
      color: user?.color,
      passcode,
    });
  }, [roomId, user]);

  // Main Socket.io room lifecycle
  useEffect(() => {
    if (!roomId || !user) return undefined;

    ensureSocketConnected();
    setConnectionStatus(socket.connected ? 'connected' : 'connecting');

    const join = () => attemptJoin(lastPasscodeRef.current);

    const onConnect = () => {
      setConnectionStatus('connected');
      join();
    };
    const onDisconnect = () => setConnectionStatus('disconnected');
    const onConnectError = () => setConnectionStatus('disconnected');

    const onRoomState = (state) => {
      setAccessGate(null);
      setRoom(state.room);
      setFiles(state.files || []);
      setActiveFileId((prev) => {
        if (prev && (state.files || []).some((f) => f.fileId === prev)) return prev;
        return state.files?.[0]?.fileId || 'main';
      });
      setMessages(state.messages || []);
      setSnapshots(state.snapshots || []);
      setParticipants(state.participants || []);
      setWaitingList(state.waitingList || []);
      setLoading(false);
    };

    const onRoomAccessGate = (gate) => {
      setAccessGate(gate);
      setLoading(false);
    };

    const onAdmissionApproved = () => {
      toast.success('Host admitted you to the room!');
      setAccessGate(null);
      setLoading(true);
      attemptJoin(lastPasscodeRef.current);
    };

    const onAdmissionDenied = (data) => {
      setAccessGate({
        status: 'denied',
        roomId,
        message: data?.message || 'The host declined your request to join.',
      });
      setLoading(false);
    };

    const onKickedFromRoom = (data) => {
      setAccessGate({
        status: 'kicked',
        roomId,
        message: data?.message || 'You were removed from this room by the host.',
      });
      setRoom(null);
    };

    const onWaitingRoomUpdated = (list) => {
      setWaitingList(list || []);
    };

    const onWaitingRequest = (guest) => {
      toast.info(`${guest.username} is waiting to join this room`);
    };

    const onRoomSettingsUpdated = (settings) => {
      setRoom((prev) => (prev ? { ...prev, ...settings } : prev));
    };

    const onRoomPasscodeUpdated = ({ passcode }) => {
      setRoom((prev) => (prev ? { ...prev, passcode } : prev));
    };

    const onJoinedRoom = (res) => {
      if (!res?.success && res?.status === 'not_found') {
        toast.error(res?.message || 'Room not found');
        navigate('/rooms', { replace: true });
      }
    };

    const onParticipantsUpdated = (list) => {
      setParticipants(list || []);
    };

    const onUserJoined = ({ username: joined, timestamp }) => {
      setMessages((prev) => [
        ...prev,
        {
          _id: `sys-join-${Date.now()}-${joined}`,
          sender: 'System',
          type: 'system',
          content: `${joined} joined the room`,
          timestamp,
        },
      ]);
    };

    const onUserLeft = ({ username: left, timestamp }) => {
      setMessages((prev) => [
        ...prev,
        {
          _id: `sys-leave-${Date.now()}-${left}`,
          sender: 'System',
          type: 'system',
          content: `${left} left the room`,
          timestamp,
        },
      ]);
      setTypingMap((prev) => {
        const next = { ...prev };
        delete next[left];
        return next;
      });
      setRemoteCursors((prev) => {
        const next = { ...prev };
        delete next[left];
        return next;
      });
    };

    const onCodeUpdated = ({ fileId, content, updatedBy, updatedByColor, cursor, updatedAt }) => {
      setFiles((prev) =>
        prev.map((f) =>
          f.fileId === fileId ? { ...f, content, updatedBy, updatedAt } : f
        )
      );
      if (updatedBy && updatedBy !== user.username && cursor) {
        setRemoteCursors((prev) => ({
          ...prev,
          [updatedBy]: {
            ...(prev[updatedBy] || {}),
            username: updatedBy,
            color: updatedByColor || prev[updatedBy]?.color || '#6366f1',
            fileId,
            row: Number(cursor.row) || 1,
            column: Number(cursor.column) || 1,
            updatedAt: Date.now(),
          },
        }));
      }
    };

    const onSaveStatus = ({ status }) => {
      setSaveStatus(status);
    };

    const onLanguageUpdated = ({ fileId, language }) => {
      setFiles((prev) =>
        prev.map((f) => (f.fileId === fileId ? { ...f, language } : f))
      );
      setRoom((prev) => (prev ? { ...prev, language } : prev));
    };

    const onFileCreated = ({ file, createdBy }) => {
      setFiles((prev) => (prev.some((f) => f.fileId === file.fileId) ? prev : [...prev, file]));
      if (createdBy && createdBy !== user.username) {
        toast.info(`${createdBy} created ${file.name}`);
      }
    };

    const onFileRenamed = ({ fileId, name, language }) => {
      setFiles((prev) =>
        prev.map((f) => (f.fileId === fileId ? { ...f, name, language } : f))
      );
    };

    const onFileDeleted = ({ fileId, deletedBy }) => {
      setFiles((prev) => {
        const next = prev.filter((f) => f.fileId !== fileId);
        if (activeFileIdRef.current === fileId && next[0]) {
          setActiveFileId(next[0].fileId);
        }
        return next;
      });
      if (deletedBy && deletedBy !== user.username) {
        toast.info(`${deletedBy} deleted a file`);
      }
    };

    const onChatMessage = (msg) => {
      setMessages((prev) => [...prev, msg]);
      if (!showRightRef.current || rightTabRef.current !== 'chat') {
        setUnreadCount((c) => c + 1);
      }
    };

    const onTypingUpdated = ({ username: typer, color, isTyping, target }) => {
      setTypingMap((prev) => {
        const next = { ...prev };
        if (isTyping) {
          next[typer] = { username: typer, color, target };
        } else {
          delete next[typer];
        }
        return next;
      });
    };

    const onCursorUpdated = (cursor) => {
      setRemoteCursors((prev) => ({ ...prev, [cursor.username]: cursor }));
    };

    const onCursorRemoved = ({ username: left }) => {
      setRemoteCursors((prev) => {
        const next = { ...prev };
        delete next[left];
        return next;
      });
    };

    const onSnapshotCreated = ({ snapshot }) => {
      setSnapshots((prev) => [snapshot, ...prev]);
      toast.success(`Snapshot "${snapshot.label}" saved`);
    };

    const onSnapshotRestored = ({ files: restoredFiles, snapshotLabel, restoredBy }) => {
      setFiles(restoredFiles || []);
      if (restoredFiles?.length && !restoredFiles.some((f) => f.fileId === activeFileIdRef.current)) {
        setActiveFileId(restoredFiles[0].fileId);
      }
      toast.info(`${restoredBy} restored "${snapshotLabel}"`);
    };

    const onRoomDeleted = ({ deletedBy }) => {
      toast.warning(`This room was deleted by ${deletedBy}`);
      navigate('/rooms', { replace: true });
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.on('roomState', onRoomState);
    socket.on('roomAccessGate', onRoomAccessGate);
    socket.on('admissionApproved', onAdmissionApproved);
    socket.on('admissionDenied', onAdmissionDenied);
    socket.on('kickedFromRoom', onKickedFromRoom);
    socket.on('waitingRoomUpdated', onWaitingRoomUpdated);
    socket.on('waitingRequest', onWaitingRequest);
    socket.on('roomSettingsUpdated', onRoomSettingsUpdated);
    socket.on('roomPasscodeUpdated', onRoomPasscodeUpdated);
    socket.on('joinedRoom', onJoinedRoom);
    socket.on('participantsUpdated', onParticipantsUpdated);
    socket.on('userJoined', onUserJoined);
    socket.on('userLeft', onUserLeft);
    socket.on('codeUpdated', onCodeUpdated);
    socket.on('saveStatus', onSaveStatus);
    socket.on('languageUpdated', onLanguageUpdated);
    socket.on('fileCreated', onFileCreated);
    socket.on('fileRenamed', onFileRenamed);
    socket.on('fileDeleted', onFileDeleted);
    socket.on('chatMessage', onChatMessage);
    socket.on('typingUpdated', onTypingUpdated);
    socket.on('cursorUpdated', onCursorUpdated);
    socket.on('cursorRemoved', onCursorRemoved);
    socket.on('snapshotCreated', onSnapshotCreated);
    socket.on('snapshotRestored', onSnapshotRestored);
    socket.on('roomDeleted', onRoomDeleted);

    if (socket.connected) {
      join();
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('roomState', onRoomState);
      socket.off('roomAccessGate', onRoomAccessGate);
      socket.off('admissionApproved', onAdmissionApproved);
      socket.off('admissionDenied', onAdmissionDenied);
      socket.off('kickedFromRoom', onKickedFromRoom);
      socket.off('waitingRoomUpdated', onWaitingRoomUpdated);
      socket.off('waitingRequest', onWaitingRequest);
      socket.off('roomSettingsUpdated', onRoomSettingsUpdated);
      socket.off('roomPasscodeUpdated', onRoomPasscodeUpdated);
      socket.off('joinedRoom', onJoinedRoom);
      socket.off('participantsUpdated', onParticipantsUpdated);
      socket.off('userJoined', onUserJoined);
      socket.off('userLeft', onUserLeft);
      socket.off('codeUpdated', onCodeUpdated);
      socket.off('saveStatus', onSaveStatus);
      socket.off('languageUpdated', onLanguageUpdated);
      socket.off('fileCreated', onFileCreated);
      socket.off('fileRenamed', onFileRenamed);
      socket.off('fileDeleted', onFileDeleted);
      socket.off('chatMessage', onChatMessage);
      socket.off('typingUpdated', onTypingUpdated);
      socket.off('cursorUpdated', onCursorUpdated);
      socket.off('cursorRemoved', onCursorRemoved);
      socket.off('snapshotCreated', onSnapshotCreated);
      socket.off('snapshotRestored', onSnapshotRestored);
      socket.off('roomDeleted', onRoomDeleted);
      socket.emit('leaveRoom');
    };
  }, [roomId, user, navigate, toast, attemptJoin]);

  const isHost = Boolean(room && user && room.owner === user.username);

  const activeFile = useMemo(
    () => files.find((f) => f.fileId === activeFileId) || files[0] || null,
    [files, activeFileId]
  );

  const typingUsers = useMemo(() => Object.values(typingMap), [typingMap]);

  const handleSelectFile = useCallback(
    (fileId) => {
      setActiveFileId(fileId);
      socket.emit('activeFileChange', { roomId, fileId });
    },
    [roomId]
  );

  const handleCodeChange = useCallback(
    (newCode, cursor = null) => {
      if (!activeFile) return;
      setSaveStatus('saving');
      setFiles((prev) =>
        prev.map((f) => (f.fileId === activeFile.fileId ? { ...f, content: newCode } : f))
      );
      socket.emit('codeChange', {
        roomId,
        fileId: activeFile.fileId,
        content: newCode,
        cursor,
      });

      socket.emit('typingStatus', { roomId, isTyping: true, target: 'editor' });
      if (editorTypingTimerRef.current) clearTimeout(editorTypingTimerRef.current);
      editorTypingTimerRef.current = setTimeout(() => {
        socket.emit('typingStatus', { roomId, isTyping: false, target: 'editor' });
      }, 1500);
    },
    [activeFile, roomId]
  );

  const handleLanguageChange = useCallback(
    (newLang) => {
      if (!activeFile) return;
      socket.emit('languageChange', {
        roomId,
        fileId: activeFile.fileId,
        language: newLang,
      });
    },
    [activeFile, roomId]
  );

  const handleCursorMove = useCallback(
    (row, column, selection = null) => {
      setCursorPos({ row, column });
      if (!activeFile) return;
      socket.emit('cursorMove', {
        roomId,
        fileId: activeFile.fileId,
        row,
        column,
        selection,
      });
    },
    [activeFile, roomId]
  );

  const handleCreateFile = useCallback(
    (name) => {
      const language = inferLanguageFromName(name) || room?.language || 'javascript';
      socket.emit('fileCreate', { roomId, name, language, content: '' }, (res) => {
        if (res?.success && res.file) {
          setActiveFileId(res.file.fileId);
          socket.emit('activeFileChange', { roomId, fileId: res.file.fileId });
        } else if (res?.message) {
          toast.error(res.message);
        }
      });
    },
    [roomId, room, toast]
  );

  const handleRenameFile = useCallback(
    (fileId, name) => {
      socket.emit('fileRename', { roomId, fileId, name }, (res) => {
        if (res && !res.success && res.message) toast.error(res.message);
      });
    },
    [roomId, toast]
  );

  const handleDeleteFile = useCallback(
    (fileId) => {
      const target = files.find((f) => f.fileId === fileId);
      if (!target || !window.confirm(`Delete "${target.name}"?`)) return;
      socket.emit('fileDelete', { roomId, fileId }, (res) => {
        if (res && !res.success && res.message) toast.error(res.message);
      });
    },
    [files, roomId, toast]
  );

  const handleDownloadFile = useCallback(() => {
    if (!activeFile) return;
    const blob = new Blob([activeFile.content || ''], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.name;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${activeFile.name}`);
  }, [activeFile, toast]);

  const handleSendMessage = useCallback(
    (payload) => {
      socket.emit('sendMessage', { roomId, ...payload });
    },
    [roomId]
  );

  const handleChatTyping = useCallback(
    (isTyping) => {
      socket.emit('typingStatus', { roomId, isTyping, target: 'chat' });
    },
    [roomId]
  );

  const handleCreateSnapshot = useCallback(
    (label) => {
      socket.emit('snapshotCreate', { roomId, label });
    },
    [roomId]
  );

  const handleRestoreSnapshot = useCallback(
    (snapshotId) => {
      socket.emit('snapshotRestore', { roomId, snapshotId });
    },
    [roomId]
  );

  // Zoom-style host controls
  const handleAdmitUser = useCallback((targetSocketId) => {
    socket.emit('admitUser', { roomId, targetSocketId });
  }, [roomId]);

  const handleAdmitAll = useCallback(() => {
    socket.emit('admitAll', { roomId });
  }, [roomId]);

  const handleDenyUser = useCallback((targetSocketId) => {
    socket.emit('denyUser', { roomId, targetSocketId });
  }, [roomId]);

  const handleKickUser = useCallback((targetUsername) => {
    socket.emit('kickUser', { roomId, targetUsername });
  }, [roomId]);

  const handleSaveSecurity = useCallback((settings) => {
    socket.emit('updateRoomSettings', { roomId, ...settings }, (res) => {
      if (res?.success) {
        toast.success('Security settings updated');
      } else if (res?.message) {
        toast.error(res.message);
      }
    });
  }, [roomId, toast]);

  const handleRunCode = useCallback(() => {
    if (!activeFile) return;
    const langInfo = getLanguageInfo(activeFile.language);
    setShowOutput(true);

    if (langInfo.runnable === 'html') {
      setOutputMode('preview');
      setExecutionTime(null);
      setPreviewDoc(buildHtmlPreviewDoc(activeFile, files));
      return;
    }

    if (langInfo.runnable === 'js') {
      setOutputMode('console');
      setLogs([]);
      setExecutionTime(null);
      const runId = `run_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      activeRunIdRef.current = runId;
      if (runnerIframeRef.current) {
        runnerIframeRef.current.srcdoc = buildJsSandboxDoc(activeFile.content || '', runId);
      }
      return;
    }

    setOutputMode('console');
    setExecutionTime(null);
    setLogs([
      {
        level: 'info',
        text: `In-browser execution currently supports JavaScript, HTML, and CSS.\n${langInfo.label} files are fully synced with syntax highlighting & autocomplete — click the Download icon in Files to run locally.`,
      },
    ]);
  }, [activeFile, files]);

  const handleToggleLeft = () => {
    setShowLeft((prev) => {
      const next = !prev;
      if (next && window.innerWidth <= 780) setShowRight(false);
      return next;
    });
  };

  const handleToggleRight = () => {
    setShowRight((prev) => {
      const next = !prev;
      if (next && window.innerWidth <= 780) setShowLeft(false);
      if (next && rightTab === 'chat') setUnreadCount(0);
      return next;
    });
  };

  const handleSelectRightTab = (tab) => {
    setRightTab(tab);
    if (tab === 'chat') setUnreadCount(0);
  };

  if (accessGate) {
    return (
      <AccessGateScreen
        gate={accessGate}
        username={user?.username}
        onSubmitPasscode={(code) => {
          setLoading(true);
          attemptJoin(code);
        }}
        onLeave={() => navigate('/rooms')}
      />
    );
  }

  if (loading) {
    return (
      <div className="app-loader">
        <div className="spinner" />
        <span>Joining room {roomId}...</span>
      </div>
    );
  }

  return (
    <div className="room-shell">
      <RoomHeader
        room={room}
        isHost={isHost}
        participants={participants}
        waitingCount={isHost ? waitingList.length : 0}
        connectionStatus={connectionStatus}
        saveStatus={saveStatus}
        theme={theme}
        onToggleTheme={handleToggleAppTheme}
        onRun={handleRunCode}
        runDisabled={!activeFile}
        onOpenSecurity={() => setShowSecurity(true)}
        onOpenHistory={() => setShowHistory(true)}
        onOpenInvite={() => setShowInvite(true)}
        onLeave={() => navigate('/rooms')}
        showLeft={showLeft}
        onToggleLeft={handleToggleLeft}
        showRight={showRight}
        onToggleRight={handleToggleRight}
        unreadCount={unreadCount}
      />

      {/* Zoom-style live Admit/Deny banner for Host */}
      {isHost && waitingList.length > 0 && (
        <div className="waiting-banner">
          <div className="waiting-banner-text">
            <span
              className="avatar"
              style={{ width: 24, height: 24, fontSize: 11, background: waitingList[0].color || '#6366f1' }}
            >
              {waitingList[0].username.charAt(0)}
            </span>
            <span>
              <strong>{waitingList[0].username}</strong>
              {waitingList.length > 1 ? ` and ${waitingList.length - 1} other${waitingList.length > 2 ? 's' : ''}` : ''} entered the waiting room
            </span>
          </div>
          <div className="waiting-banner-actions">
            {waitingList.length > 1 ? (
              <button className="btn btn-primary btn-sm" onClick={handleAdmitAll}>
                Admit All ({waitingList.length})
              </button>
            ) : (
              <>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => handleAdmitUser(waitingList[0].socketId)}
                >
                  Admit
                </button>
                <button
                  className="btn btn-danger btn-sm"
                  onClick={() => handleDenyUser(waitingList[0].socketId)}
                >
                  Deny
                </button>
              </>
            )}
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setShowRight(true);
                setRightTab('people');
              }}
            >
              View
            </button>
          </div>
        </div>
      )}

      <div className="room-workspace">
        {showLeft && (
          <FileExplorer
            files={files}
            activeFileId={activeFile?.fileId}
            participants={participants}
            onSelectFile={handleSelectFile}
            onCreateFile={handleCreateFile}
            onRenameFile={handleRenameFile}
            onDeleteFile={handleDeleteFile}
            onDownloadFile={handleDownloadFile}
          />
        )}

        <main className="workspace-center">
          <CodeEditorPane
            files={files}
            activeFile={activeFile}
            onSelectFile={handleSelectFile}
            onCodeChange={handleCodeChange}
            onLanguageChange={handleLanguageChange}
            onCursorMove={handleCursorMove}
            editorTheme={editorTheme}
            onEditorThemeChange={setEditorTheme}
            fontSize={fontSize}
            onFontSizeChange={setFontSize}
            wordWrap={wordWrap}
            onToggleWordWrap={() => setWordWrap((w) => !w)}
            cursorPos={cursorPos}
            remoteCursors={remoteCursors}
            typingUsers={typingUsers}
            onRunShortcut={handleRunCode}
            onSnapshotShortcut={() => setShowHistory(true)}
          />

          {showOutput && (
            <OutputPanel
              mode={outputMode}
              onModeChange={setOutputMode}
              logs={logs}
              executionTime={executionTime}
              previewDoc={previewDoc}
              onRun={handleRunCode}
              onClear={() => {
                setLogs([]);
                setExecutionTime(null);
              }}
              onClose={() => setShowOutput(false)}
            />
          )}
        </main>

        {showRight && (
          <aside className="sidebar-right">
            <div className="right-tabs">
              <button
                className={`right-tab ${rightTab === 'chat' ? 'active' : ''}`}
                onClick={() => handleSelectRightTab('chat')}
              >
                <MessageIcon size={13} />
                Chat
                {unreadCount > 0 && rightTab !== 'chat' && (
                  <span className="unread-badge">{unreadCount}</span>
                )}
              </button>
              <button
                className={`right-tab ${rightTab === 'people' ? 'active' : ''}`}
                onClick={() => handleSelectRightTab('people')}
              >
                <UsersIcon size={13} />
                People ({participants.length})
                {isHost && waitingList.length > 0 && (
                  <span className="unread-badge" style={{ background: 'var(--warning)' }}>
                    {waitingList.length}
                  </span>
                )}
              </button>
            </div>

            {rightTab === 'chat' ? (
              <ChatPanel
                messages={messages}
                currentUsername={user?.username}
                activeFile={activeFile}
                onSendMessage={handleSendMessage}
                onTyping={handleChatTyping}
                typingUsers={typingUsers}
              />
            ) : (
              <ParticipantsPanel
                participants={participants}
                waitingList={waitingList}
                owner={room?.owner}
                currentUsername={user?.username}
                files={files}
                typingUsers={typingUsers}
                onAdmitUser={handleAdmitUser}
                onDenyUser={handleDenyUser}
                onAdmitAll={handleAdmitAll}
                onKickUser={handleKickUser}
              />
            )}
          </aside>
        )}
      </div>

      {/* Hidden sandboxed iframe for JavaScript execution */}
      <iframe
        ref={runnerIframeRef}
        title="js-sandbox"
        sandbox="allow-scripts"
        style={{ display: 'none' }}
      />

      {showSecurity && (
        <SecurityModal
          room={room}
          onSaveSettings={handleSaveSecurity}
          onClose={() => setShowSecurity(false)}
        />
      )}

      {showHistory && (
        <HistoryModal
          snapshots={snapshots}
          onCreateSnapshot={handleCreateSnapshot}
          onRestoreSnapshot={handleRestoreSnapshot}
          onClose={() => setShowHistory(false)}
        />
      )}

      {showInvite && (
        <InviteModal room={room} isHost={isHost} onClose={() => setShowInvite(false)} />
      )}
    </div>
  );
}
