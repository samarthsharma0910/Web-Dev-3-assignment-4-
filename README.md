# Secure Connect and Communication Platform

A server-side lab project covering authentication, authorization, a protected notes API and real-time chat.

**Stack:** Node.js, Express, jsonwebtoken, bcrypt, dotenv, Socket.IO (plus Node's built-in `EventEmitter`).
No auth boilerplate, no starter kits, no extra libraries.

## Quick start

```bash
npm install
cp .env.example .env     # then edit JWT_SECRET (a ready-to-use .env is already included for local testing)
npm start
```

Server runs on http://localhost:3000. Open that URL in two browser tabs for the chat tester page.
In a second terminal you can run `npm run demo` to see the REST flow printed in the console.

## Project layout

```
server.js                  entry point (Express + Socket.IO)
src/config/env.js          dotenv config + startup checks
src/db/store.js            small JSON-file database (see "Database" below)
src/routes/auth.js         signup, login, /me
src/routes/notes.js        notes CRUD (protected, owner-only)
src/routes/admin.js        admin-only routes (RBAC demo)
src/middleware/auth.js     authenticate (JWT) + authorize (roles)
src/middleware/errorHandler.js
src/events/                EventEmitter bus + listeners
src/socket/chat.js         authenticated Socket.IO chat
public/index.html          minimal browser chat client
scripts/demo.js            console walkthrough of the API
```

## API

| Method | Route | Auth | Notes |
|---|---|---|---|
| POST | /api/auth/signup | no | `{username, email, password}` |
| POST | /api/auth/login | no | returns a JWT |
| GET | /api/auth/me | yes | current user |
| POST | /api/notes | yes | `{title, content}` |
| GET | /api/notes | yes | your notes (admin: `?all=true` for everyone's) |
| GET | /api/notes/:id | yes | owner or admin |
| PUT | /api/notes/:id | yes | owner or admin |
| DELETE | /api/notes/:id | yes | owner or admin |
| GET | /api/admin/users | admin | list users |
| DELETE | /api/admin/users/:id | admin | remove user + their notes |

Send the token as `Authorization: Bearer <token>`.

### Example (curl)

```bash
curl -X POST localhost:3000/api/auth/signup -H "Content-Type: application/json" \
  -d '{"username":"alice","email":"alice@example.com","password":"password123"}'

curl -X POST localhost:3000/api/auth/login -H "Content-Type: application/json" \
  -d '{"email":"alice@example.com","password":"password123"}'

curl localhost:3000/api/notes                                   # 401, no token
curl localhost:3000/api/notes -H "Authorization: Bearer <token>" # 200
```

## Real-time chat (Socket.IO)

Connect with `io({ auth: { token } })`. Invalid or missing tokens are rejected during the handshake.

| Client emits | Purpose |
|---|---|
| `chat:join` (room, ack) | join a room, receive its recent history |
| `chat:message` ({room, text}, ack) | send a message (saved to the DB) |
| `chat:typing` (room) | typing indicator |
| `admin:announce` (text, ack) | broadcast to everyone, **admins only** |

Server emits: `chat:ready`, `chat:history`, `chat:message`, `chat:system`, `chat:typing`, `chat:announcement`, `presence:update`.

## Security notes

- Passwords are hashed with bcrypt (cost from `BCRYPT_ROUNDS`); hashes are never returned by the API.
- JWTs are signed with `JWT_SECRET` from `.env` and expire (`JWT_EXPIRES_IN`).
- Login errors are intentionally vague ("Invalid email or password") to avoid revealing which emails exist.
- After `MAX_FAILED_LOGINS` bad passwords the account is locked for `LOCK_MINUTES` (handled through the EventEmitter).
- Notes are owner-only; admins can override. Role checks also apply to sockets.
- Request bodies are limited to 10kb and chat messages to 500 characters, with basic flood control.
- The first admin: sign up with the email set as `ADMIN_EMAIL` in `.env`.

## EventEmitter features

`src/events/appEvents.js` is a shared emitter. Routes/sockets emit events such as `user:signup`,
`auth:failed`, `auth:locked`, `note:created`, `chat:message`; `src/events/listeners.js` logs them and
handles the failed-login lockout.

## Database

The brief allows "MongoDB / any preferred database". To keep the project runnable with zero setup
(and within the allowed-library list) data is stored in `data/db.json` through `src/db/store.js`.
It exposes `insert / find / findOne / findById / update / remove`, so you can replace that single file
with MongoDB calls without touching routes.
