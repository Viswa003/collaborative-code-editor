/**
 * Tracks active WebSocket connections, online presence, and Zoom-like waiting rooms in memory.
 * Handles multi-tab users cleanly so closing one tab does not remove a user
 * who still has another tab open in the same room.
 */
class RoomStore {
  constructor() {
    // socketId -> { socketId, roomId, username, color, activeFileId, joinedAt }
    this.connections = new Map();
    // roomId -> Set<socketId>
    this.rooms = new Map();
    // roomId -> Map<socketId, { socketId, roomId, username, color, requestedAt }>
    this.waitingRooms = new Map();
    // socketId -> roomId (for quick disconnect cleanup of waiting guests)
    this.waitingBySocket = new Map();
  }

  join(socketId, { roomId, username, color, activeFileId = 'main' }) {
    const normalizedRoom = String(roomId).toUpperCase();
    this.removeWaitingBySocket(socketId);

    const existing = this.connections.get(socketId);
    if (existing) {
      this.leave(socketId);
    }

    const wasPresent = this.hasUserInRoom(normalizedRoom, username);

    const entry = {
      socketId,
      roomId: normalizedRoom,
      username,
      color,
      activeFileId,
      joinedAt: Date.now(),
    };

    this.connections.set(socketId, entry);
    if (!this.rooms.has(normalizedRoom)) {
      this.rooms.set(normalizedRoom, new Set());
    }
    this.rooms.get(normalizedRoom).add(socketId);

    return { entry, isFirstConnection: !wasPresent };
  }

  leave(socketId) {
    const entry = this.connections.get(socketId);
    if (!entry) return null;

    this.connections.delete(socketId);
    const roomSet = this.rooms.get(entry.roomId);
    if (roomSet) {
      roomSet.delete(socketId);
      if (roomSet.size === 0) {
        this.rooms.delete(entry.roomId);
      }
    }

    const stillPresent = this.hasUserInRoom(entry.roomId, entry.username);
    return { entry, isLastConnection: !stillPresent };
  }

  addWaiting(socketId, { roomId, username, color }) {
    const normalizedRoom = String(roomId).toUpperCase();
    this.removeWaitingBySocket(socketId);

    if (!this.waitingRooms.has(normalizedRoom)) {
      this.waitingRooms.set(normalizedRoom, new Map());
    }

    const entry = {
      socketId,
      roomId: normalizedRoom,
      username,
      color,
      requestedAt: new Date().toISOString(),
    };

    this.waitingRooms.get(normalizedRoom).set(socketId, entry);
    this.waitingBySocket.set(socketId, normalizedRoom);
    return entry;
  }

  removeWaitingBySocket(socketId) {
    const roomId = this.waitingBySocket.get(socketId);
    if (!roomId) return null;
    this.waitingBySocket.delete(socketId);
    const map = this.waitingRooms.get(roomId);
    if (!map) return null;
    const entry = map.get(socketId) || null;
    map.delete(socketId);
    if (map.size === 0) {
      this.waitingRooms.delete(roomId);
    }
    return entry;
  }

  getWaitingList(roomId) {
    const normalizedRoom = String(roomId).toUpperCase();
    const map = this.waitingRooms.get(normalizedRoom);
    if (!map) return [];
    return Array.from(map.values());
  }

  getWaitingEntry(roomId, targetSocketId) {
    const normalizedRoom = String(roomId).toUpperCase();
    return this.waitingRooms.get(normalizedRoom)?.get(targetSocketId) || null;
  }

  findUserSockets(roomId, username) {
    const normalizedRoom = String(roomId).toUpperCase();
    const roomSet = this.rooms.get(normalizedRoom);
    if (!roomSet) return [];
    const results = [];
    for (const sid of roomSet) {
      const conn = this.connections.get(sid);
      if (conn && conn.username === username) {
        results.push(sid);
      }
    }
    return results;
  }

  getConnection(socketId) {
    return this.connections.get(socketId) || null;
  }

  setActiveFile(socketId, fileId) {
    const entry = this.connections.get(socketId);
    if (!entry) return null;
    entry.activeFileId = fileId;
    return entry;
  }

  hasUserInRoom(roomId, username) {
    const normalizedRoom = String(roomId).toUpperCase();
    const roomSet = this.rooms.get(normalizedRoom);
    if (!roomSet) return false;
    for (const sid of roomSet) {
      const conn = this.connections.get(sid);
      if (conn && conn.username === username) {
        return true;
      }
    }
    return false;
  }

  getRoomParticipants(roomId) {
    const normalizedRoom = String(roomId).toUpperCase();
    const roomSet = this.rooms.get(normalizedRoom);
    if (!roomSet) return [];

    const byUser = new Map();
    for (const sid of roomSet) {
      const conn = this.connections.get(sid);
      if (!conn) continue;
      if (!byUser.has(conn.username)) {
        byUser.set(conn.username, {
          username: conn.username,
          color: conn.color,
          activeFileId: conn.activeFileId,
          connections: 1,
          joinedAt: conn.joinedAt,
        });
      } else {
        const existing = byUser.get(conn.username);
        existing.connections += 1;
        existing.activeFileId = conn.activeFileId;
      }
    }

    return Array.from(byUser.values()).sort((a, b) => a.joinedAt - b.joinedAt);
  }

  getOnlineCountsMap() {
    const map = {};
    for (const roomId of this.rooms.keys()) {
      map[roomId] = this.getRoomParticipants(roomId);
    }
    return map;
  }
}

const roomStore = new RoomStore();

module.exports = { roomStore };
