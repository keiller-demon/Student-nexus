# Student Hub

A full-stack web app for students with a community feed, DM chat, AI study assistant (OpenAI SSE streaming), flashcards, notifications, and a leaderboard.

## Architecture

- **Frontend**: React + Vite (`artifacts/student-hub`) at path `/`
- **Backend**: Express 5 API server (`artifacts/api-server`) at path `/api`
- **Database**: PostgreSQL via Drizzle ORM (`lib/db`)
- **Auth**: Replit Auth (OIDC/PKCE) via `lib/replit-auth-web` + `artifacts/api-server/src/lib/auth.ts`
- **AI**: OpenAI via Replit AI Integrations proxy (`lib/integrations-openai-ai-server`)
- **Shared types**: OpenAPI spec in `lib/api-spec`, Zod schemas in `lib/api-zod`, React Query hooks in `lib/api-client-react`

## Features

1. **Community Feed** — create posts (text + image), like/save, comment threads (`/`, `/trending`, `/saved`)
2. **Direct Messages** — per-conversation chat with real-time polling (`/chat`, `/chat/:id`)
3. **AI Study Assistant** — SSE-streaming chat with GPT, supports image/vision uploads (`/ai`)
4. **Flashcards** — create decks, add cards, study with 3D flip animation (`/flashcards`, `/flashcards/:id`)
5. **User Profiles** — view profile, post history (`/profile/:id`)
6. **Notifications** — bell icon with dropdown; triggered on likes, comments, and DMs; auto-polls every 15s
7. **Leaderboard** — top 100 users by posts + answers, with rank tags (#glob no 1 etc.) and podium top 3 (`/leaderboard`)

## Database Schema (lib/db/src/schema/)

- `usersTable`, `sessionsTable` — auth (auth.ts)
- `postsTable`, `postLikesTable`, `savedPostsTable` — community (posts.ts)
- `commentsTable` — post comments (comments.ts)
- `chatConversationsTable`, `chatMessagesTable` — DM chat (chat.ts)
- `flashcardDecksTable`, `flashcardsTable` — flashcards (flashcards.ts)
- `conversationsTable`, `messagesTable` — AI chat (conversations.ts, messages.ts) — `messagesTable` has `imageUrl` column
- `notificationsTable` — notifications (notifications.ts) with type enum: like/comment/message

## API Routes (artifacts/api-server/src/routes/)

- `/api/healthz` — health check
- `/api/auth/*` — login, callback, logout, user
- `/api/posts`, `/api/posts/:id`, `/api/posts/:id/like`, `/api/posts/:id/save`
- `/api/posts/:id/comments`
- `/api/posts/trending`, `/api/posts/saved`
- `/api/users/:id`, `/api/users/:id/posts`
- `/api/chat/conversations`, `/api/chat/conversations/:id/messages`
- `/api/flashcards/decks`, `/api/flashcards/decks/:id`, `/api/flashcards/decks/:id/cards`
- `/api/openai/conversations`, `/api/openai/conversations/:id/messages` (SSE, supports imageUrl for vision)
- `/api/notifications`, `/api/notifications/read-all`, `/api/notifications/:id/read`
- `/api/leaderboard`

## Notification Trigger Points

- `posts.ts` — like a post → notifies post author
- `comments.ts` — new comment → notifies post author
- `chat.ts` — send DM → notifies recipient

## Key Libraries

- `lib/api-spec` — OpenAPI spec + Orval codegen config
- `lib/api-zod` — generated Zod validation schemas
- `lib/api-client-react` — generated React Query hooks
- `lib/replit-auth-web` — `useAuth()` hook for frontend auth state
- `lib/integrations-openai-ai-server` — OpenAI client using Replit AI Integrations

## Development Notes

- Run codegen after changing OpenAPI spec: `pnpm --filter @workspace/api-spec run codegen`
- Push DB schema changes: `pnpm --filter @workspace/db run push`
- Typecheck frontend: `pnpm --filter @workspace/student-hub run typecheck`
- The `replit-auth-web` tsconfig is non-composite (exports directly from src) — don't add as a project reference in leaf packages
- SSE streaming for AI uses GPT via Replit AI Integrations proxy (no user API key needed)
- Image uploads use base64 data URLs stored in the DB directly (no external storage)
- AI vision uses `gpt-4o` model when imageUrl is provided, falls back to `gpt-4o-mini` for text-only
- Leaderboard and notifications use raw fetch (not generated hooks) since they weren't in the original OpenAPI spec
