# CoCoEd — Real-Time Collaborative Code Editor

CoCoEd v2 is a refactored, full-stack collaborative IDE built with **React 18 + Vite**, **Node.js + Express**, **Socket.io**, **MongoDB + Mongoose**, and **Ace Editor**.

## Features

- **Authentication & Sessions**: Secure signup/login/logout with `bcryptjs` password hashing, Passport Local strategy, persistent Express sessions, and user color avatars.
- **Room Lobby Dashboard**: Create public or private rooms with starter templates, join by 6-character code, search and filter by language, view live online counts, and delete rooms you own.
- **Real-Time Collaborative Editing**: Instant multi-file code sync powered by Socket.io with debounced MongoDB auto-save, live save status indicator, and React 18 StrictMode-safe presence tracking.
- **Multi-File Workspace**: Create, rename, switch between, delete, and download files right in the room sidebar. File-language detection works automatically from extensions.
- **17 Languages & 7 Editor Themes**: Full Ace syntax highlighting, live autocomplete, adjustable font size, and word wrap for JavaScript, TypeScript, Python, HTML, CSS, Java, C/C++, C#, Go, Rust, Ruby, PHP, Swift, Kotlin, JSON, Markdown, and SQL.
- **Sandboxed Code Runner & Live Preview**:
  - Run **JavaScript** safely in an isolated iframe sandbox with captured `console.log`/`warn`/`error`, return values, stack traces, and execution timing (`Ctrl+Enter`).
  - Preview **HTML/CSS/JS** live directly in the workspace (automatically combines room CSS & JS files).
- **Presence & Activity Indicators**: Online developer avatars, host crown badge, active file dots in the sidebar, typing indicators (editor & chat), and remote cursor positions.
- **Room Chat & Code Snippets**: Persistent real-time chat with timestamps, sender colors, system events, unread badges, Enter-to-send, and one-click code snippet sharing.
- **Version Snapshots**: Save named checkpoints (`Ctrl+S`) of all files in the room and restore any snapshot for everyone in real time.
- **Dark & Light Themes**: Full theme toggle across the auth screen, dashboard, and IDE workspace.

## Project Structure

```
.
├── package.json              # Root orchestration scripts
├── .env.example              # Environment variable template
├── server/
│   ├── package.json
│   └── src/
│       ├── index.js          # Express + Socket.io + MongoDB entry
│       ├── config/           # env, db, passport
│       ├── middleware/       # requireAuth
│       ├── models/           # User, Room
│       ├── routes/           # authRoutes, roomRoutes
│       ├── socket/           # roomStore, handlers
│       └── utils/            # roomId, templates
└── client/
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── config/           # languages & editor themes
        ├── context/          # Auth, Theme, Toast
        ├── services/         # api, socket
        ├── styles/           # auth, dashboard, room, components
        └── components/       # auth, dashboard, room, common
```

## Quick Start

### Prerequisites
- **Node.js** 18+
- **MongoDB** running locally (default: `mongodb://127.0.0.1:27017/collaborative-code-editor`)

### Setup

1. Install dependencies:
   ```bash
   npm install
   npm run install:all
   ```

2. (Optional) Copy `.env.example` to `.env` and adjust values as needed.

3. Start both backend (`:3001`) and frontend (`:5173`) in development mode:
   ```bash
   npm run dev
   ```

4. Or build the client and serve everything from the single Express server (`:3001`):
   ```bash
   npm run build
   npm start
   ```

## Keyboard Shortcuts (Inside Room)

| Shortcut | Action |
| --- | --- |
| `Ctrl+Enter` / `Cmd+Enter` | Run JavaScript or preview HTML/CSS |
| `Ctrl+S` / `Cmd+S` | Open Version Snapshots modal |
| `Enter` (in chat) | Send message |
| `Shift+Enter` (in chat) | New line |
| `Esc` | Close active modal |
