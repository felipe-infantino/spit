# SPIT — Codebase Guide

Educational platform for freestyle rap. Fullstack monorepo: `backend/` (Hono + Prisma + Postgres + R2) and `frontend/` (React 19 + Tailwind v4).

## Dev Commands

```bash
# Backend (port 8000)
cd backend && pnpm dev          # tsx watch src/main.ts

# Frontend (port 5173)
cd frontend && pnpm dev         # vite
```

## Project Structure

```
spit/
├── backend/
│   ├── src/
│   │   ├── main.ts       # All routes + server entry
│   │   ├── auth.ts       # verifyGoogleToken, signJwt, verifyJwt
│   │   ├── db.ts         # Prisma client + all DB functions
│   │   ├── r2.ts         # S3Client + createPresignedPutUrl, deleteObject
│   │   └── env.ts        # env object + checkEnv() (runs at import)
│   └── prisma/
│       └── schema.prisma # Source of truth for DB models
└── frontend/
    └── src/
        ├── App.tsx        # Root: navbar, page state, auth flow
        ├── UploadsPage.tsx
        ├── App.css        # Custom animations: .spinner, .glass-nav, .gradient-card, .profile-ring
        └── index.css      # CSS variables (--accent, --text, --text-h, --bg, --border, --code-bg, --accent-bg)
```

## Backend Patterns

### Adding a route

All routes live in `src/main.ts`. Protected routes call `requireAuth(c)` which extracts and verifies the JWT from `Authorization: Bearer <token>`:

```ts
app.get('/api/resource', async (c) => {
  const userId = await requireAuth(c);
  // userId is the User.id (UUID string)
  return c.json(await getSomethingByUser(userId));
});
```

Errors: throw `new HTTPException(status, { message: '...' })`. The global handler formats them as `{ detail: "..." }`.

### Adding a DB model

1. Edit `prisma/schema.prisma`
2. `pnpm prisma migrate dev --name <migration_name>`  — creates migration + regenerates client
3. Add typed functions in `src/db.ts` using the shared `prisma` instance
4. Import and call from `src/main.ts`

If you only change schema without migrating, run `pnpm prisma generate` to update the client types.

### Auth flow

- Login: `POST /api/auth/google/login` → verifies Google token → upserts user → returns `{ user, token }`
- Token: HS256 JWT, 7-day expiry, payload `{ sub: userId, email }`, signed with `JWT_SECRET`
- Protected routes: `requireAuth(c)` returns `userId` (UUID string)

### R2 uploads (presigned PUT)

```
POST /api/songs/presign  →  create Song (status: pending), return { song, presignedUrl }
PUT <presignedUrl>       →  browser uploads directly to R2 (no server involved)
PATCH /api/songs/:id/status  →  set status to 'uploaded' or 'failed'
DELETE /api/songs/:id    →  deletes R2 object (if uploaded) + DB record
```

Storage key format: `uploads/${userId}/${songId}/${sanitizedName}.${ext}`  
The `songId` is pre-generated with `randomUUID()` before the DB insert so it can be embedded in the path.

## Frontend Patterns

### Page routing

No router library. State-based in `App.tsx`:

```ts
const [page, setPage] = useState<'home' | 'uploads'>('home')
```

To add a page:
1. Add the value to the union type
2. Add a nav button in the navbar section (look for `{/* Center: Nav links */}`)
3. Add a branch in the main content ternary
4. Create the component file in `src/`

### Auth state

User stored in `localStorage` as `spit_user` (JSON), JWT as `spit_token`. Both are set on login and cleared on logout. `UploadsPage` reads the token directly from localStorage via `getToken()`.

### API calls

Native `fetch`. Base URL from `import.meta.env.VITE_API_URL` (default `http://localhost:8000`). Authenticated requests need `Authorization: Bearer ${getToken()}` header.

### Styling

Tailwind v4 — use CSS variable shorthand syntax, **not** the bracket syntax:
- ✅ `bg-(--accent)` `text-(--text-h)` `hover:bg-(--code-bg)`
- ❌ `bg-[var(--accent)]` `text-[var(--text-h)]`

Reuse existing CSS classes: `.glass-nav`, `.gradient-card`, `.spinner`, `.profile-ring`, `.logo-text`, `.dropdown-enter`.

Dark mode is automatic via `@media (prefers-color-scheme: dark)` — CSS variables swap, no class toggling needed.

## Database Models

```prisma
User   { id (UUID), google_id, email, name, picture_url, created_at, last_login_at }
Song   { id (UUID), user_id (FK→User), title, original_filename, storage_key,
         status (pending|uploaded|failed), file_size, mime_type, created_at, updated_at }
```

## Environment Variables

**Backend** (`backend/.env`):
| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | OAuth2 |
| `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | Cloudflare R2 credentials |
| `R2_S3_ENDPOINT` | R2 S3-compatible endpoint URL |
| `BUCKET_NAME` | R2 bucket name (`spit-dev`) |
| `JWT_SECRET` | HS256 signing key (min 32 chars) |

**Frontend** (`frontend/.env`):
| Variable | Purpose |
|---|---|
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `VITE_API_URL` | Backend base URL (default `http://localhost:8000`) |

`checkEnv()` in `env.ts` runs at startup and throws if any backend variable is missing.

## Key Dependencies

**Backend:** Hono 4.4, `@hono/node-server`, Prisma 7 + `@prisma/adapter-pg`, `jose` (JWT), `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`, `google-auth-library`, `tsx` (runtime)

**Frontend:** React 19, Tailwind CSS v4 (via `@tailwindcss/vite`), `@react-oauth/google`
