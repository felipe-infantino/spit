import './env.ts';
import { randomUUID } from 'crypto';
import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { cors } from 'hono/cors';
import { HTTPException } from 'hono/http-exception';
import type { Context } from 'hono';
import { verifyGoogleToken, signJwt, verifyJwt } from './auth.js';
import { connectDB, disconnectDB, upsertUser, createSong, updateSongStatus, getSongsByUser, getSong, deleteSong } from './db.js';
import { createPresignedPutUrl, deleteObject } from './r2.js';


const app = new Hono();

// Global Error Handler to format errors exactly like FastAPI (using { detail: "..." })
app.onError((err, c) => {
  if (err instanceof HTTPException) {
    c.status(err.status);
    return c.json({ detail: err.message });
  }
  console.error('Unhandled error:', err);
  c.status(500);
  return c.json({ detail: err.message || 'Internal Server Error' });
});

// Configure CORS to match the Vite dev server ports
app.use('*', cors({
  origin: (origin) => {
    const allowed = ['http://localhost:5173', 'http://127.0.0.1:5173'];
    if (allowed.includes(origin)) {
      return origin;
    }
    // Fallback origin
    return 'http://localhost:5173';
  },
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));

async function requireAuth(c: Context): Promise<string> {
  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    throw new HTTPException(401, { message: 'Authorization required.' });
  }
  const payload = await verifyJwt(authHeader.slice(7));
  return payload.sub;
}

// Root endpoint
app.get('/', (c) => {
  return c.json({ status: 'running' });
});

// Google Login endpoint
app.post('/api/auth/google/login', async (c) => {
  let body;
  try {
    body = await c.req.json();
  } catch (e) {
    throw new HTTPException(400, { message: 'Invalid JSON body' });
  }

  const { token } = body;
  if (!token) {
    throw new HTTPException(400, { message: 'Google login token is required.' });
  }

  // 1. Verify the Google ID Token
  const idinfo = await verifyGoogleToken(token);

  const google_id = idinfo.sub;
  const email = idinfo.email;
  const name = idinfo.name || 'Google User';
  const picture_url = idinfo.picture || null;

  if (!google_id || !email) {
    throw new HTTPException(400, {
      message: 'Token does not contain required user identifiers.',
    });
  }

  // 2. Upsert user via Prisma
  try {
    const user = await upsertUser(google_id, email, name, picture_url);
    const jwtToken = await signJwt(user.id, user.email);

    console.log(`User logged in: ${email}`);
    return c.json({ user, token: jwtToken });
  } catch (e: any) {
    console.error('Failed to upsert user in database:', e);
    throw new HTTPException(500, {
      message: `Failed to upsert user in database: ${e.message || e}`,
    });
  }
});

// Create presigned PUT URL and song record
app.post('/api/songs/presign', async (c) => {
  const userId = await requireAuth(c);
  const { title, filename, file_size, mime_type } = await c.req.json();

  if (!title || !filename || !file_size || !mime_type) {
    throw new HTTPException(400, { message: 'title, filename, file_size, mime_type required.' });
  }

  const lastDot = filename.lastIndexOf('.');
  const ext = lastDot !== -1 ? filename.slice(lastDot + 1).toLowerCase() : 'bin';
  const base = (lastDot !== -1 ? filename.slice(0, lastDot) : filename)
    .replace(/[^a-zA-Z0-9]/g, '-').toLowerCase().slice(0, 100);
  const songId = randomUUID();
  const storageKey = `uploads/${userId}/${songId}/${base}.${ext}`;

  const song = await createSong({ id: songId, user_id: userId, title, original_filename: filename, storage_key: storageKey, file_size, mime_type });
  const presignedUrl = await createPresignedPutUrl(storageKey, mime_type);

  return c.json({ song, presignedUrl });
});

// Update song status after upload attempt
app.patch('/api/songs/:songId/status', async (c) => {
  const userId = await requireAuth(c);
  const { status } = await c.req.json();

  if (!['pending', 'uploaded', 'failed'].includes(status)) {
    throw new HTTPException(400, { message: 'status must be pending, uploaded, or failed.' });
  }

  const result = await updateSongStatus(c.req.param('songId'), userId, status);
  if (result.count === 0) {
    throw new HTTPException(404, { message: 'Song not found.' });
  }

  return c.json({ ok: true });
});

// Delete a song and its R2 object (if uploaded)
app.delete('/api/songs/:songId', async (c) => {
  const userId = await requireAuth(c);
  const song = await getSong(c.req.param('songId'), userId);
  if (!song) throw new HTTPException(404, { message: 'Song not found.' });

  if (song.status === 'uploaded') {
    try { await deleteObject(song.storage_key); } catch { /* proceed even if R2 delete fails */ }
  }

  await deleteSong(song.id, userId);
  return c.json({ ok: true });
});

// List songs for authenticated user
app.get('/api/songs', async (c) => {
  const userId = await requireAuth(c);
  return c.json(await getSongsByUser(userId));
});

// Startup logic: connect Prisma and start server
const port = 8000;

async function main() {
  try {
    connectDB();

    serve({
      fetch: app.fetch,
      port: port,
      hostname: '0.0.0.0',
    }, (info) => {
      console.log(`SPIT Hono Backend is running on http://${info.address}:${info.port}`);
    });
  } catch (e) {
    console.error('Failed to start server:', e);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGINT', async () => {
  await disconnectDB();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await disconnectDB();
  process.exit(0);
});

main();
