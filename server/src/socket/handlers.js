const { Room } = require('../models/Room');
const { pickColorForName } = require('../models/User');
const { roomStore } = require('./roomStore');
const { generateShortId } = require('../utils/roomId');
const { normalizeLanguage, inferLanguageFromFilename } = require('../utils/templates');

// Debounce timers for persisting file edits: key = `${roomId}:${fileId}`
const pendingSaves = new Map();

function scheduleFileSave(io, roomId, fileId, content, updatedBy) {
  const key = `${roomId}:${fileId}`;
  const existing = pendingSaves.get(key);
  if (existing) {
    clearTimeout(existing);
  }

  io.to(roomId).emit('saveStatus', { status: 'saving', fileId });

  const timer = setTimeout(async () => {
    pendingSaves.delete(key);
    try {
      await Room.updateOne(
        { roomId, 'files.fileId': fileId },
        {
          $set: {
            'files.$.content': content,
            'files.$.updatedBy': updatedBy,
            'files.$.updatedAt': new Date(),
            updatedAt: new Date(),
          },
        }
      );
      io.to(roomId).emit('saveStatus', {
        status: 'saved',
        fileId,
        savedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error(`[socket] Failed saving ${key}:`, err.message);
      io.to(roomId).emit('saveStatus', { status: 'error', fileId });
    }
  }, 450);

  pendingSaves.set(key, timer);
}

function registerSocketHandlers(io) {
  io.on('connection', (socket) => {
    const getUserFromSocket = (fallbackUsername, fallbackColor) => {
      const sessionUser = socket.request?.user;
      const username = sessionUser?.username || String(fallbackUsername || '').trim();
      const color = sessionUser?.color || fallbackColor || pickColorForName(username);
      return { username, color };
    };

    const emitWaitingList = (roomId) => {
      const list = roomStore.getWaitingList(roomId);
      io.to(roomId).emit('waitingRoomUpdated', list);
      return list;
    };

    const pushSystemMessage = async (roomId, content) => {
      const sysMsg = {
        sender: 'System',
        senderColor: '#6366f1',
        content,
        type: 'system',
        timestamp: new Date(),
      };
      try {
        await Room.updateOne(
          { roomId },
          { $push: { messages: { $each: [sysMsg], $slice: -500 } } }
        );
      } catch {
        // non-fatal
      }
      io.to(roomId).emit('chatMessage', sysMsg);
    };

    const completeJoin = async (room, username, color, callback) => {
      const roomId = room.roomId;

      if (room.ensureFiles()) {
        await room.save();
      }

      const previous = roomStore.getConnection(socket.id);
      if (previous && previous.roomId !== roomId) {
        socket.leave(previous.roomId);
        const leftResult = roomStore.leave(socket.id);
        if (leftResult) {
          io.to(previous.roomId).emit(
            'participantsUpdated',
            roomStore.getRoomParticipants(previous.roomId)
          );
          if (leftResult.isLastConnection) {
            socket.to(previous.roomId).emit('userLeft', {
              username: previous.username,
              timestamp: new Date().toISOString(),
            });
          }
        }
      }

      socket.join(roomId);
      const firstFileId = room.files[0]?.fileId || 'main';
      const { isFirstConnection } = roomStore.join(socket.id, {
        roomId,
        username,
        color,
        activeFileId: firstFileId,
      });

      const participants = roomStore.getRoomParticipants(roomId);
      const isHost = room.owner === username;
      const waitingList = roomStore.getWaitingList(roomId);

      const roomState = {
        room: {
          roomId: room.roomId,
          name: room.name,
          description: room.description || '',
          owner: room.owner || '',
          language: room.language || 'javascript',
          isPublic: room.isPublic !== false,
          waitingRoomEnabled: Boolean(room.waitingRoomEnabled),
          isLocked: Boolean(room.isLocked),
          hasPasscode: Boolean(room.passcode),
          passcode: isHost ? room.passcode || '' : undefined,
          createdAt: room.createdAt,
          updatedAt: room.updatedAt,
        },
        files: room.files,
        messages: room.messages.slice(-200),
        snapshots: room.snapshots.slice(-30).reverse(),
        participants,
        waitingList,
      };

      socket.emit('roomState', roomState);
      io.to(roomId).emit('participantsUpdated', participants);
      io.to(roomId).emit('waitingRoomUpdated', waitingList);

      if (isFirstConnection) {
        socket.to(roomId).emit('userJoined', {
          username,
          color,
          timestamp: new Date().toISOString(),
        });
      }

      const ok = { success: true, status: 'joined', roomId };
      if (typeof callback === 'function') callback(ok);
      socket.emit('joinedRoom', ok);
    };

    socket.on('joinRoom', async (payload = {}, callback) => {
      try {
        const roomId = String(payload.roomId || '').trim().toUpperCase();
        const passcode = String(payload.passcode || '').trim();
        const { username, color } = getUserFromSocket(payload.username, payload.color);

        if (!roomId || !username) {
          const err = { success: false, status: 'error', message: 'Room ID and username are required.' };
          if (typeof callback === 'function') callback(err);
          socket.emit('joinedRoom', err);
          return;
        }

        const room = await Room.findOne({ roomId });
        if (!room) {
          const err = { success: false, status: 'not_found', message: `Room "${roomId}" was not found.` };
          if (typeof callback === 'function') callback(err);
          socket.emit('joinedRoom', err);
          return;
        }

        const isHost = room.owner === username;
        const isApproved =
          isHost ||
          (Array.isArray(room.approvedUsers) && room.approvedUsers.includes(username));

        // 1. Locked room check (host and already-approved users can enter)
        if (room.isLocked && !isApproved) {
          const res = {
            success: false,
            status: 'locked',
            roomId: room.roomId,
            roomName: room.name,
            owner: room.owner || 'Host',
            message: 'This room is currently locked by the host.',
          };
          if (typeof callback === 'function') callback(res);
          socket.emit('roomAccessGate', res);
          return;
        }

        // 2. Passcode check (like Zoom meeting passcode)
        if (room.passcode && !isApproved) {
          if (passcode !== room.passcode) {
            const res = {
              success: false,
              status: 'passcode_required',
              roomId: room.roomId,
              roomName: room.name,
              owner: room.owner || 'Host',
              wrongPasscode: Boolean(passcode),
              message: passcode ? 'Incorrect passcode. Please try again.' : 'This room requires a passcode.',
            };
            if (typeof callback === 'function') callback(res);
            socket.emit('roomAccessGate', res);
            return;
          }
        }

        // 3. Waiting room check (like Zoom Waiting Room — host approves!)
        if (room.waitingRoomEnabled && !isApproved) {
          const waitingEntry = roomStore.addWaiting(socket.id, {
            roomId: room.roomId,
            username,
            color,
          });
          const waitingList = emitWaitingList(room.roomId);

          // Notify host sockets inside the room so an Admit/Deny banner pops up immediately
          const hostSockets = room.owner ? roomStore.findUserSockets(room.roomId, room.owner) : [];
          for (const hsid of hostSockets) {
            io.to(hsid).emit('waitingRequest', {
              ...waitingEntry,
              roomId: room.roomId,
            });
          }

          const waitPayload = {
            success: false,
            status: 'waiting',
            roomId: room.roomId,
            roomName: room.name,
            owner: room.owner || 'Host',
            waitingCount: waitingList.length,
            hostOnline: hostSockets.length > 0,
            message: 'Waiting for the host to let you in...',
          };
          if (typeof callback === 'function') callback(waitPayload);
          socket.emit('roomAccessGate', waitPayload);
          return;
        }

        // If user provided the right passcode (and no waiting room), remember approval
        if (!isApproved && room.passcode && passcode === room.passcode) {
          await Room.updateOne({ roomId }, { $addToSet: { approvedUsers: username } });
        }

        await completeJoin(room, username, color, callback);
      } catch (error) {
        console.error('[socket] joinRoom error:', error.message);
        const err = { success: false, status: 'error', message: 'Failed to join room.' };
        if (typeof callback === 'function') callback(err);
        socket.emit('joinedRoom', err);
      }
    });

    // Host admits a single user from waiting room
    socket.on('admitUser', async ({ roomId, targetSocketId } = {}, callback) => {
      try {
        const conn = roomStore.getConnection(socket.id);
        const targetRoom = String(roomId || conn?.roomId || '').toUpperCase();
        if (!conn || !targetRoom || !targetSocketId) return;

        const room = await Room.findOne({ roomId: targetRoom });
        if (!room || room.owner !== conn.username) {
          if (typeof callback === 'function') callback({ success: false, message: 'Host permission required.' });
          return;
        }

        const waitingEntry = roomStore.getWaitingEntry(targetRoom, targetSocketId);
        if (!waitingEntry) {
          emitWaitingList(targetRoom);
          if (typeof callback === 'function') callback({ success: false, message: 'User is no longer waiting.' });
          return;
        }

        roomStore.removeWaitingBySocket(targetSocketId);
        await Room.updateOne(
          { roomId: targetRoom },
          { $addToSet: { approvedUsers: waitingEntry.username } }
        );

        io.to(targetSocketId).emit('admissionApproved', {
          roomId: targetRoom,
          admittedBy: conn.username,
        });
        emitWaitingList(targetRoom);
        if (typeof callback === 'function') callback({ success: true });
      } catch (err) {
        console.error('[socket] admitUser error:', err.message);
      }
    });

    // Host admits everyone in waiting room
    socket.on('admitAll', async ({ roomId } = {}, callback) => {
      try {
        const conn = roomStore.getConnection(socket.id);
        const targetRoom = String(roomId || conn?.roomId || '').toUpperCase();
        if (!conn || !targetRoom) return;

        const room = await Room.findOne({ roomId: targetRoom });
        if (!room || room.owner !== conn.username) return;

        const waitingList = roomStore.getWaitingList(targetRoom);
        if (waitingList.length === 0) return;

        const usernames = waitingList.map((w) => w.username);
        await Room.updateOne(
          { roomId: targetRoom },
          { $addToSet: { approvedUsers: { $each: usernames } } }
        );

        for (const w of waitingList) {
          roomStore.removeWaitingBySocket(w.socketId);
          io.to(w.socketId).emit('admissionApproved', {
            roomId: targetRoom,
            admittedBy: conn.username,
          });
        }
        emitWaitingList(targetRoom);
        if (typeof callback === 'function') callback({ success: true, count: waitingList.length });
      } catch (err) {
        console.error('[socket] admitAll error:', err.message);
      }
    });

    // Host denies a waiting user
    socket.on('denyUser', async ({ roomId, targetSocketId } = {}, callback) => {
      try {
        const conn = roomStore.getConnection(socket.id);
        const targetRoom = String(roomId || conn?.roomId || '').toUpperCase();
        if (!conn || !targetRoom || !targetSocketId) return;

        const room = await Room.findOne({ roomId: targetRoom });
        if (!room || room.owner !== conn.username) return;

        const entry = roomStore.removeWaitingBySocket(targetSocketId);
        if (entry) {
          io.to(targetSocketId).emit('admissionDenied', {
            roomId: targetRoom,
            message: 'The host declined your request to join this room.',
          });
        }
        emitWaitingList(targetRoom);
        if (typeof callback === 'function') callback({ success: true });
      } catch (err) {
        console.error('[socket] denyUser error:', err.message);
      }
    });

    // Host removes/kicks an active participant (like Zoom Remove)
    socket.on('kickUser', async ({ roomId, targetUsername } = {}, callback) => {
      try {
        const conn = roomStore.getConnection(socket.id);
        const targetRoom = String(roomId || conn?.roomId || '').toUpperCase();
        if (!conn || !targetRoom || !targetUsername || targetUsername === conn.username) return;

        const room = await Room.findOne({ roomId: targetRoom });
        if (!room || room.owner !== conn.username) {
          if (typeof callback === 'function') callback({ success: false, message: 'Host permission required.' });
          return;
        }

        await Room.updateOne(
          { roomId: targetRoom },
          { $pull: { approvedUsers: targetUsername } }
        );

        const targetSockets = roomStore.findUserSockets(targetRoom, targetUsername);
        for (const tsid of targetSockets) {
          const targetSocket = io.sockets.sockets.get(tsid);
          if (targetSocket) {
            targetSocket.emit('kickedFromRoom', {
              roomId: targetRoom,
              removedBy: conn.username,
              message: 'You were removed from the room by the host.',
            });
            targetSocket.leave(targetRoom);
          }
          roomStore.leave(tsid);
        }

        io.to(targetRoom).emit('participantsUpdated', roomStore.getRoomParticipants(targetRoom));
        io.to(targetRoom).emit('cursorRemoved', { username: targetUsername });
        await pushSystemMessage(targetRoom, `${targetUsername} was removed by ${conn.username}`);
        if (typeof callback === 'function') callback({ success: true });
      } catch (err) {
        console.error('[socket] kickUser error:', err.message);
      }
    });

    // Host toggles Waiting Room / Lock Room / Passcode live (Zoom Security menu!)
    socket.on('updateRoomSettings', async ({ roomId, waitingRoomEnabled, isLocked, passcode } = {}, callback) => {
      try {
        const conn = roomStore.getConnection(socket.id);
        const targetRoom = String(roomId || conn?.roomId || '').toUpperCase();
        if (!conn || !targetRoom) return;

        const room = await Room.findOne({ roomId: targetRoom });
        if (!room || room.owner !== conn.username) {
          if (typeof callback === 'function') callback({ success: false, message: 'Only the host can change security settings.' });
          return;
        }

        if (typeof waitingRoomEnabled === 'boolean') room.waitingRoomEnabled = waitingRoomEnabled;
        if (typeof isLocked === 'boolean') room.isLocked = isLocked;
        if (typeof passcode === 'string') room.passcode = passcode.trim().slice(0, 20);

        await room.save();

        // Broadcast public flags to everyone, and actual passcode only to host sockets
        const publicSettings = {
          waitingRoomEnabled: Boolean(room.waitingRoomEnabled),
          isLocked: Boolean(room.isLocked),
          hasPasscode: Boolean(room.passcode),
        };
        io.to(targetRoom).emit('roomSettingsUpdated', publicSettings);

        const hostSockets = roomStore.findUserSockets(targetRoom, room.owner);
        for (const hsid of hostSockets) {
          io.to(hsid).emit('roomPasscodeUpdated', { passcode: room.passcode || '' });
        }

        io.emit('roomsChanged', { type: 'updated', room: room.toSummary(roomStore.getRoomParticipants(targetRoom)) });
        if (typeof callback === 'function') callback({ success: true, settings: publicSettings });
      } catch (err) {
        console.error('[socket] updateRoomSettings error:', err.message);
      }
    });

    const handleLeave = () => {
      // Remove from waiting room if this socket was waiting
      const waitingEntry = roomStore.removeWaitingBySocket(socket.id);
      if (waitingEntry) {
        emitWaitingList(waitingEntry.roomId);
      }

      const result = roomStore.leave(socket.id);
      if (!result) return;
      const { entry, isLastConnection } = result;
      socket.leave(entry.roomId);
      io.to(entry.roomId).emit('participantsUpdated', roomStore.getRoomParticipants(entry.roomId));
      io.to(entry.roomId).emit('cursorRemoved', { username: entry.username });
      if (isLastConnection) {
        socket.to(entry.roomId).emit('userLeft', {
          username: entry.username,
          timestamp: new Date().toISOString(),
        });
      }
    };

    socket.on('leaveRoom', handleLeave);

    socket.on('codeChange', ({ roomId, fileId, content, cursor } = {}) => {
      const conn = roomStore.getConnection(socket.id);
      const targetRoom = String(roomId || conn?.roomId || '').toUpperCase();
      if (!conn || !targetRoom || !fileId || typeof content !== 'string') return;

      const updatedBy = conn.username;
      const normalizedCursor = cursor
        ? {
            row: Number(cursor.row) || 1,
            column: Number(cursor.column) || 1,
          }
        : null;

      socket.to(targetRoom).emit('codeUpdated', {
        fileId,
        content,
        updatedBy,
        updatedByColor: conn.color,
        cursor: normalizedCursor,
        updatedAt: new Date().toISOString(),
      });

      if (normalizedCursor) {
        socket.to(targetRoom).emit('cursorUpdated', {
          username: conn.username,
          color: conn.color,
          fileId,
          row: normalizedCursor.row,
          column: normalizedCursor.column,
          selection: null,
          updatedAt: Date.now(),
        });
      }

      scheduleFileSave(io, targetRoom, fileId, content, updatedBy);
    });

    socket.on('cursorMove', ({ roomId, fileId, row, column, selection } = {}) => {
      const conn = roomStore.getConnection(socket.id);
      if (!conn) return;
      const targetRoom = String(roomId || conn.roomId).toUpperCase();
      socket.to(targetRoom).emit('cursorUpdated', {
        username: conn.username,
        color: conn.color,
        fileId,
        row: Number(row) || 1,
        column: Number(column) || 1,
        selection: selection || null,
        updatedAt: Date.now(),
      });
    });

    socket.on('typingStatus', ({ roomId, isTyping, target = 'editor' } = {}) => {
      const conn = roomStore.getConnection(socket.id);
      if (!conn) return;
      const targetRoom = String(roomId || conn.roomId).toUpperCase();
      socket.to(targetRoom).emit('typingUpdated', {
        username: conn.username,
        color: conn.color,
        isTyping: Boolean(isTyping),
        target,
      });
    });

    socket.on('activeFileChange', ({ roomId, fileId } = {}) => {
      const updated = roomStore.setActiveFile(socket.id, fileId);
      if (!updated) return;
      const targetRoom = String(roomId || updated.roomId).toUpperCase();
      io.to(targetRoom).emit('participantsUpdated', roomStore.getRoomParticipants(targetRoom));
    });

    socket.on('languageChange', async ({ roomId, fileId, language } = {}) => {
      try {
        const conn = roomStore.getConnection(socket.id);
        const targetRoom = String(roomId || conn?.roomId || '').toUpperCase();
        if (!conn || !targetRoom || !language) return;
        const normalized = normalizeLanguage(language);

        if (fileId) {
          await Room.updateOne(
            { roomId: targetRoom, 'files.fileId': fileId },
            { $set: { 'files.$.language': normalized, language: normalized } }
          );
        } else {
          await Room.updateOne({ roomId: targetRoom }, { $set: { language: normalized } });
        }

        io.to(targetRoom).emit('languageUpdated', {
          fileId,
          language: normalized,
          updatedBy: conn.username,
        });
      } catch (err) {
        console.error('[socket] languageChange error:', err.message);
      }
    });

    socket.on('fileCreate', async ({ roomId, name, language, content = '' } = {}, callback) => {
      try {
        const conn = roomStore.getConnection(socket.id);
        const targetRoom = String(roomId || conn?.roomId || '').toUpperCase();
        const trimmedName = String(name || '').trim();
        if (!conn || !targetRoom || !trimmedName) {
          if (typeof callback === 'function') callback({ success: false, message: 'File name required.' });
          return;
        }

        const room = await Room.findOne({ roomId: targetRoom });
        if (!room) return;

        if (room.files.some((f) => f.name.toLowerCase() === trimmedName.toLowerCase())) {
          if (typeof callback === 'function') {
            callback({ success: false, message: 'A file with that name already exists.' });
          }
          return;
        }

        const detectedLang = normalizeLanguage(
          language || inferLanguageFromFilename(trimmedName) || room.language || 'javascript'
        );

        const newFile = {
          fileId: generateShortId('file'),
          name: trimmedName,
          language: detectedLang,
          content: String(content),
          updatedBy: conn.username,
          updatedAt: new Date(),
        };

        room.files.push(newFile);
        await room.save();

        io.to(targetRoom).emit('fileCreated', { file: newFile, createdBy: conn.username });
        if (typeof callback === 'function') callback({ success: true, file: newFile });
      } catch (err) {
        console.error('[socket] fileCreate error:', err.message);
        if (typeof callback === 'function') callback({ success: false, message: 'Failed to create file.' });
      }
    });

    socket.on('fileRename', async ({ roomId, fileId, name } = {}, callback) => {
      try {
        const conn = roomStore.getConnection(socket.id);
        const targetRoom = String(roomId || conn?.roomId || '').toUpperCase();
        const trimmedName = String(name || '').trim();
        if (!conn || !targetRoom || !fileId || !trimmedName) return;

        const room = await Room.findOne({ roomId: targetRoom });
        if (!room) return;

        const file = room.files.find((f) => f.fileId === fileId);
        if (!file) return;

        if (room.files.some((f) => f.fileId !== fileId && f.name.toLowerCase() === trimmedName.toLowerCase())) {
          if (typeof callback === 'function') {
            callback({ success: false, message: 'Another file already uses that name.' });
          }
          return;
        }

        file.name = trimmedName;
        const inferred = inferLanguageFromFilename(trimmedName);
        if (inferred) file.language = inferred;
        file.updatedAt = new Date();
        await room.save();

        io.to(targetRoom).emit('fileRenamed', {
          fileId,
          name: file.name,
          language: file.language,
          updatedBy: conn.username,
        });
        if (typeof callback === 'function') callback({ success: true });
      } catch (err) {
        console.error('[socket] fileRename error:', err.message);
      }
    });

    socket.on('fileDelete', async ({ roomId, fileId } = {}, callback) => {
      try {
        const conn = roomStore.getConnection(socket.id);
        const targetRoom = String(roomId || conn?.roomId || '').toUpperCase();
        if (!conn || !targetRoom || !fileId) return;

        const room = await Room.findOne({ roomId: targetRoom });
        if (!room) return;

        if (room.files.length <= 1) {
          if (typeof callback === 'function') {
            callback({ success: false, message: 'Cannot delete the last file in the room.' });
          }
          return;
        }

        room.files = room.files.filter((f) => f.fileId !== fileId);
        await room.save();

        io.to(targetRoom).emit('fileDeleted', { fileId, deletedBy: conn.username });
        if (typeof callback === 'function') callback({ success: true });
      } catch (err) {
        console.error('[socket] fileDelete error:', err.message);
      }
    });

    socket.on('sendMessage', async ({ roomId, content, type = 'text', language = '' } = {}, callback) => {
      try {
        const conn = roomStore.getConnection(socket.id);
        if (!conn) return;
        const targetRoom = String(roomId || conn.roomId).toUpperCase();
        const text = String(content || '').trim();
        if (!text) return;

        const room = await Room.findOne({ roomId: targetRoom });
        if (!room) return;

        const messageObj = {
          sender: conn.username,
          senderColor: conn.color,
          content: text.slice(0, 4000),
          type: type === 'code' ? 'code' : 'text',
          language: type === 'code' ? normalizeLanguage(language) : '',
          timestamp: new Date(),
        };

        room.messages.push(messageObj);
        if (room.messages.length > 500) {
          room.messages = room.messages.slice(-500);
        }
        await room.save();

        const savedMsg = room.messages[room.messages.length - 1];
        io.to(targetRoom).emit('chatMessage', savedMsg);
        if (typeof callback === 'function') callback({ success: true, message: savedMsg });
      } catch (err) {
        console.error('[socket] sendMessage error:', err.message);
        if (typeof callback === 'function') callback({ success: false });
      }
    });

    socket.on('snapshotCreate', async ({ roomId, label } = {}, callback) => {
      try {
        const conn = roomStore.getConnection(socket.id);
        if (!conn) return;
        const targetRoom = String(roomId || conn.roomId).toUpperCase();

        const room = await Room.findOne({ roomId: targetRoom });
        if (!room) return;

        const snapshot = {
          snapshotId: generateShortId('snap'),
          label: String(label || '').trim() || `Snapshot ${room.snapshots.length + 1}`,
          createdBy: conn.username,
          files: room.files.map((f) => ({
            fileId: f.fileId,
            name: f.name,
            language: f.language,
            content: f.content,
            updatedBy: f.updatedBy,
            updatedAt: f.updatedAt,
          })),
          createdAt: new Date(),
        };

        room.snapshots.push(snapshot);
        if (room.snapshots.length > 40) {
          room.snapshots = room.snapshots.slice(-40);
        }
        await room.save();

        io.to(targetRoom).emit('snapshotCreated', { snapshot });
        if (typeof callback === 'function') callback({ success: true, snapshot });
      } catch (err) {
        console.error('[socket] snapshotCreate error:', err.message);
        if (typeof callback === 'function') callback({ success: false, message: 'Failed to save snapshot.' });
      }
    });

    socket.on('snapshotRestore', async ({ roomId, snapshotId } = {}, callback) => {
      try {
        const conn = roomStore.getConnection(socket.id);
        if (!conn) return;
        const targetRoom = String(roomId || conn.roomId).toUpperCase();

        const room = await Room.findOne({ roomId: targetRoom });
        if (!room) return;

        const snapshot = room.snapshots.find((s) => s.snapshotId === snapshotId);
        if (!snapshot) {
          if (typeof callback === 'function') callback({ success: false, message: 'Snapshot not found.' });
          return;
        }

        room.files = snapshot.files.map((f) => ({
          fileId: f.fileId,
          name: f.name,
          language: f.language,
          content: f.content,
          updatedBy: conn.username,
          updatedAt: new Date(),
        }));
        await room.save();

        io.to(targetRoom).emit('snapshotRestored', {
          files: room.files,
          snapshotLabel: snapshot.label,
          restoredBy: conn.username,
        });
        if (typeof callback === 'function') callback({ success: true });
      } catch (err) {
        console.error('[socket] snapshotRestore error:', err.message);
        if (typeof callback === 'function') callback({ success: false, message: 'Failed to restore snapshot.' });
      }
    });

    socket.on('disconnect', () => {
      handleLeave();
    });
  });
}

module.exports = { registerSocketHandlers };
