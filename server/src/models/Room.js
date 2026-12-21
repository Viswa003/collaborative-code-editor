const mongoose = require('mongoose');

const fileSchema = new mongoose.Schema(
  {
    fileId: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    language: {
      type: String,
      default: 'javascript',
      trim: true,
    },
    content: {
      type: String,
      default: '',
    },
    updatedBy: {
      type: String,
      default: '',
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    sender: {
      type: String,
      required: true,
      trim: true,
    },
    senderColor: {
      type: String,
      default: '#6366f1',
    },
    content: {
      type: String,
      required: true,
      maxlength: 4000,
    },
    type: {
      type: String,
      enum: ['text', 'code', 'system'],
      default: 'text',
    },
    language: {
      type: String,
      default: '',
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const snapshotSchema = new mongoose.Schema(
  {
    snapshotId: {
      type: String,
      required: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    createdBy: {
      type: String,
      required: true,
    },
    files: [fileSchema],
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const roomSchema = new mongoose.Schema(
  {
    roomId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 60,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 200,
    },
    owner: {
      type: String,
      required: true,
      trim: true,
    },
    language: {
      type: String,
      default: 'javascript',
      trim: true,
    },
    isPublic: {
      type: Boolean,
      default: true,
    },
    waitingRoomEnabled: {
      type: Boolean,
      default: false,
    },
    isLocked: {
      type: Boolean,
      default: false,
    },
    passcode: {
      type: String,
      default: '',
      trim: true,
      maxlength: 20,
    },
    approvedUsers: {
      type: [String],
      default: [],
    },
    files: {
      type: [fileSchema],
      default: [],
    },
    messages: {
      type: [messageSchema],
      default: [],
    },
    snapshots: {
      type: [snapshotSchema],
      default: [],
    },
    // Legacy compatibility fields (auto-migrated on read if present)
    code: {
      type: String,
      default: undefined,
    },
    participants: {
      type: [String],
      default: undefined,
    },
  },
  {
    timestamps: true,
  }
);

roomSchema.methods.ensureFiles = function ensureFiles() {
  if (!this.files || this.files.length === 0) {
    this.files = [
      {
        fileId: 'main',
        name: 'main.js',
        language: this.language || 'javascript',
        content: this.code || '',
        updatedBy: this.owner || '',
        updatedAt: new Date(),
      },
    ];
    return true;
  }
  return false;
};

roomSchema.methods.toSummary = function toSummary(onlineUsers = []) {
  return {
    roomId: this.roomId,
    name: this.name,
    description: this.description || '',
    owner: this.owner || '',
    language: this.language || 'javascript',
    isPublic: this.isPublic !== false,
    waitingRoomEnabled: Boolean(this.waitingRoomEnabled),
    isLocked: Boolean(this.isLocked),
    hasPasscode: Boolean(this.passcode),
    fileCount: Array.isArray(this.files) && this.files.length > 0 ? this.files.length : 1,
    messageCount: Array.isArray(this.messages) ? this.messages.length : 0,
    onlineCount: onlineUsers.length,
    onlineUsers: onlineUsers.slice(0, 5),
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const Room = mongoose.model('Room', roomSchema);

module.exports = { Room };
