const express = require('express');
const { Room } = require('../models/Room');
const { requireAuth } = require('../middleware/auth');
const { roomStore } = require('../socket/roomStore');
const { generateRoomId } = require('../utils/roomId');
const { normalizeLanguage, getStarterFile } = require('../utils/templates');

function createRoomRouter(io) {
  const router = express.Router();

  router.use(requireAuth);

  // List available rooms
  router.get('/', async (req, res) => {
    try {
      const search = String(req.query.q || '').trim().toLowerCase();
      const langFilter = String(req.query.language || '').trim().toLowerCase();

      const query = {
        $or: [{ isPublic: { $ne: false } }, { owner: req.user.username }],
      };

      const rooms = await Room.find(query)
        .select('roomId name description owner language isPublic waitingRoomEnabled isLocked passcode files messages createdAt updatedAt')
        .sort({ updatedAt: -1 })
        .limit(100);

      const onlineMap = roomStore.getOnlineCountsMap();

      let summaries = rooms.map((room) => room.toSummary(onlineMap[room.roomId] || []));

      if (search) {
        summaries = summaries.filter(
          (r) =>
            r.name.toLowerCase().includes(search) ||
            r.roomId.toLowerCase().includes(search) ||
            (r.description || '').toLowerCase().includes(search) ||
            (r.owner || '').toLowerCase().includes(search)
        );
      }

      if (langFilter && langFilter !== 'all') {
        summaries = summaries.filter((r) => r.language === normalizeLanguage(langFilter));
      }

      // Sort active rooms first, then most recently updated
      summaries.sort((a, b) => {
        if (b.onlineCount !== a.onlineCount) return b.onlineCount - a.onlineCount;
        return new Date(b.updatedAt) - new Date(a.updatedAt);
      });

      return res.json({ status: 'success', rooms: summaries });
    } catch (error) {
      console.error('[rooms] list error:', error);
      return res.status(500).json({ status: 'error', message: 'Failed to load rooms.' });
    }
  });

  // Create a room
  router.post('/', async (req, res) => {
    try {
      const name = String(req.body?.name || '').trim();
      const description = String(req.body?.description || '').trim();
      const language = normalizeLanguage(req.body?.language || 'javascript');
      const isPublic = req.body?.isPublic !== false;
      const waitingRoomEnabled = Boolean(req.body?.waitingRoomEnabled);
      const passcode = String(req.body?.passcode || '').trim().slice(0, 20);

      if (!name || name.length > 60) {
        return res.status(400).json({
          status: 'failure',
          message: 'Room name is required (max 60 characters).',
        });
      }

      let roomId = generateRoomId(6);
      let attempts = 0;
      while (attempts < 10 && (await Room.exists({ roomId }))) {
        roomId = generateRoomId(6);
        attempts += 1;
      }

      const starterFile = getStarterFile(language, 'main');
      starterFile.updatedBy = req.user.username;

      const room = new Room({
        roomId,
        name,
        description,
        owner: req.user.username,
        language,
        isPublic,
        waitingRoomEnabled,
        isLocked: false,
        passcode,
        approvedUsers: [req.user.username],
        files: [starterFile],
        messages: [
          {
            sender: 'System',
            senderColor: '#6366f1',
            content: `${req.user.username} created "${name}" (${roomId}). Share the room code to collaborate!`,
            type: 'system',
            timestamp: new Date(),
          },
        ],
        snapshots: [],
      });

      await room.save();

      const summary = room.toSummary([]);
      io.emit('roomsChanged', { type: 'created', room: summary });

      return res.status(201).json({
        status: 'success',
        room: summary,
      });
    } catch (error) {
      console.error('[rooms] create error:', error);
      return res.status(500).json({ status: 'error', message: 'Failed to create room.' });
    }
  });

  // Get single room
  router.get('/:roomId', async (req, res) => {
    try {
      const roomId = String(req.params.roomId || '').trim().toUpperCase();
      const room = await Room.findOne({ roomId });
      if (!room) {
        return res.status(404).json({ status: 'failure', message: 'Room not found.' });
      }
      if (room.ensureFiles()) {
        await room.save();
      }
      const onlineUsers = roomStore.getRoomParticipants(room.roomId);
      return res.json({
        status: 'success',
        room: {
          ...room.toSummary(onlineUsers),
          files: room.files,
          messages: room.messages.slice(-200),
          snapshots: room.snapshots.slice(-30).reverse(),
        },
      });
    } catch (error) {
      console.error('[rooms] get error:', error);
      return res.status(500).json({ status: 'error', message: 'Failed to fetch room.' });
    }
  });

  // Update room metadata
  router.patch('/:roomId', async (req, res) => {
    try {
      const roomId = String(req.params.roomId || '').trim().toUpperCase();
      const room = await Room.findOne({ roomId });
      if (!room) {
        return res.status(404).json({ status: 'failure', message: 'Room not found.' });
      }

      if (typeof req.body?.name === 'string' && room.owner === req.user.username) {
        const trimmed = req.body.name.trim();
        if (trimmed) room.name = trimmed.slice(0, 60);
      }
      if (typeof req.body?.description === 'string' && room.owner === req.user.username) {
        room.description = req.body.description.trim().slice(0, 200);
      }
      if (typeof req.body?.isPublic === 'boolean' && room.owner === req.user.username) {
        room.isPublic = req.body.isPublic;
      }
      if (typeof req.body?.waitingRoomEnabled === 'boolean' && room.owner === req.user.username) {
        room.waitingRoomEnabled = req.body.waitingRoomEnabled;
      }
      if (typeof req.body?.isLocked === 'boolean' && room.owner === req.user.username) {
        room.isLocked = req.body.isLocked;
      }
      if (typeof req.body?.passcode === 'string' && room.owner === req.user.username) {
        room.passcode = req.body.passcode.trim().slice(0, 20);
      }
      if (typeof req.body?.language === 'string') {
        room.language = normalizeLanguage(req.body.language);
      }

      await room.save();
      const summary = room.toSummary(roomStore.getRoomParticipants(room.roomId));
      io.emit('roomsChanged', { type: 'updated', room: summary });
      io.to(room.roomId).emit('roomSettingsUpdated', {
        waitingRoomEnabled: Boolean(room.waitingRoomEnabled),
        isLocked: Boolean(room.isLocked),
        hasPasscode: Boolean(room.passcode),
      });

      return res.json({ status: 'success', room: summary });
    } catch (error) {
      console.error('[rooms] update error:', error);
      return res.status(500).json({ status: 'error', message: 'Failed to update room.' });
    }
  });

  // Delete a room (owner only)
  router.delete('/:roomId', async (req, res) => {
    try {
      const roomId = String(req.params.roomId || '').trim().toUpperCase();
      const room = await Room.findOne({ roomId });
      if (!room) {
        return res.status(404).json({ status: 'failure', message: 'Room not found.' });
      }
      if (room.owner !== req.user.username) {
        return res.status(403).json({
          status: 'failure',
          message: 'Only the room owner can delete this room.',
        });
      }

      await Room.deleteOne({ roomId });
      io.to(roomId).emit('roomDeleted', { roomId, deletedBy: req.user.username });
      io.emit('roomsChanged', { type: 'deleted', roomId });

      return res.json({ status: 'success', roomId });
    } catch (error) {
      console.error('[rooms] delete error:', error);
      return res.status(500).json({ status: 'error', message: 'Failed to delete room.' });
    }
  });

  return router;
}

module.exports = { createRoomRouter };
