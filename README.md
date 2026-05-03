# ProjectFlow — Full Stack Project Management

## Quick Start

### 1. Start MongoDB
```bash
# macOS
brew services start mongodb-community

# Ubuntu/Linux
sudo systemctl start mongod

# Windows: start from MongoDB Compass or Services panel
```

### 2. Start Backend
```bash
cd backend
npm install
npm start
# Runs on http://localhost:5000
```

### 3. Start Frontend
```bash
# Open a NEW terminal
cd frontend
npm install
npm start
# Opens http://localhost:3000
```

### 4. Open http://localhost:3000 — Register and start using the app!

---

## Features
- Register / Login with JWT auth
- Create group projects with color themes
- Kanban boards — drag & drop tasks between columns
- Create tasks with priority, due date, labels, assignees
- Comment on tasks with real-time typing indicators
- Add team members to projects
- Real-time notifications via WebSockets (Socket.IO)
- Live online/offline presence indicator

## Tech Stack
- **Frontend**: React 18, React Router v6, Axios, Socket.IO Client
- **Backend**: Node.js, Express, Socket.IO
- **Database**: MongoDB + Mongoose
- **Auth**: JWT + bcrypt
