# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A real-time file transfer and chat web application built with Vue 3 + TypeScript frontend and Express + WebSocket backend. Users can create/join sessions to share files and chat in real-time.

## Commands

```bash
# Development
npm run dev              # Start Vite dev server (frontend on port 5173)
npm run dev:server       # Start Express server (port 3000)
npm run build            # Build Vue app (type-check with vue-tsc)
npm run preview          # Preview production build

# Production
npm run start            # Run Express server in production mode (serves Vue build)
docker-compose up -d    # Run with Docker (port 3000)
```

## Architecture

### Frontend (Vue 3 + TypeScript)
- **src/views/**: Page components (LoginView, RegisterView, HomeView, ChatView)
- **src/components/**: Reusable components (SessionCard, FileUpload, MessageList, etc.)
- **src/composables/**: Vue composition API hooks (useSession, useUser, useWebSocket, useFileUpload)
- **src/utils/**: API client and helpers
- **src/types/**: TypeScript type definitions
- **src/router/**: Vue Router configuration

### Backend (Express + WebSocket)
- **server.cjs**: Main entry point, Express app setup
- **websocket.cjs**: WebSocket server for real-time messaging
- **db.cjs**: SQL.js database initialization and queries
- **routes/auth.cjs**: Authentication endpoints (register, login)
- **routes/sessions.cjs**: Session management endpoints
- **cleanup.cjs**: Scheduled file cleanup service

### Data Model
- **SQLite** (via sql.js): Users, sessions, messages, files stored in-memory with persistence to `data/`
- **File uploads**: Stored in `uploads/` directory with unique UUIDs

### Vite Configuration
- Dev proxy routes `/api` and `/ws` to backend at localhost:3000
- `@` alias maps to `src/`

## Key Patterns

- WebSocket used for real-time chat and session updates
- JWT-style session tokens stored in localStorage
- File upload via multipart/form-data to `/api/sessions/:id/files`
