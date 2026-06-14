# SPIT Backend

Hono API server on Node.js with Prisma 7 + PostgreSQL and Cloudflare R2 for file storage.

## Stack

- **Runtime:** Node.js + tsx
- **Framework:** Hono 4
- **ORM:** Prisma 7 (driver adapter: `@prisma/adapter-pg`)
- **Auth:** Google OAuth2 (`google-auth-library`) + HS256 JWT (`jose`)
- **Storage:** Cloudflare R2 via AWS S3 SDK (presigned PUT URLs)

## Setup

```bash
pnpm install
```

Copy `.env.example` to `.env` and fill in all variables (see below).

```bash
# Apply DB migrations and generate Prisma client
pnpm prisma migrate dev
```

## Dev

```bash
pnpm dev        # tsx watch src/main.ts — hot reload on port 8000
```

## Build

```bash
pnpm build      # tsc → dist/
```

## Environment Variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string |
| `GOOGLE_CLIENT_ID` | Google OAuth2 client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth2 client secret |
| `R2_ACCESS_KEY_ID` | Cloudflare R2 access key |
| `R2_SECRET_ACCESS_KEY` | Cloudflare R2 secret key |
| `R2_S3_ENDPOINT` | R2 S3-compatible endpoint URL |
| `BUCKET_NAME` | R2 bucket name |
| `JWT_SECRET` | HS256 signing key (min 32 chars) |

## API Routes

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/` | — | Health check |
| `POST` | `/api/auth/google/login` | — | Exchange Google ID token for JWT |
| `POST` | `/api/songs/presign` | JWT | Create song record + presigned PUT URL |
| `PATCH` | `/api/songs/:id/status` | JWT | Update song status after upload |
| `GET` | `/api/songs` | JWT | List songs for authenticated user |
| `DELETE` | `/api/songs/:id` | JWT | Delete song from DB and R2 |

## Project Structure

```
src/
├── main.ts    # All routes + server startup
├── auth.ts    # verifyGoogleToken, signJwt, verifyJwt
├── db.ts      # Prisma client + typed DB functions
├── r2.ts      # S3Client + createPresignedPutUrl, deleteObject
└── env.ts     # Validated env object (checkEnv runs at import)
prisma/
└── schema.prisma
```
