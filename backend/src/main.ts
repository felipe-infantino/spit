import './env.ts';
import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { cors } from 'hono/cors';
import { HTTPException } from 'hono/http-exception';
import { verifyGoogleToken } from './auth.js';
import { connectDB, disconnectDB, upsertUser } from './db.js';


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
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));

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

    console.log(`User logged in: ${email}`);
    return c.json(user);
  } catch (e: any) {
    console.error('Failed to upsert user in database:', e);
    throw new HTTPException(500, {
      message: `Failed to upsert user in database: ${e.message || e}`,
    });
  }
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
