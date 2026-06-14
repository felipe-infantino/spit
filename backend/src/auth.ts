import { OAuth2Client } from 'google-auth-library';
import { HTTPException } from 'hono/http-exception';
import { SignJWT, jwtVerify } from 'jose';
import { env } from './env.js';

export async function verifyGoogleToken(token: string): Promise<any> {
  const clientId = env.google_client_id;
  if (!clientId) {
    throw new HTTPException(500, {
      message: 'Google Client ID is not configured on the backend.',
    });
  }

  const client = new OAuth2Client(clientId);
  try {
    const ticket = await client.verifyIdToken({
      idToken: token,
      audience: clientId,
    });

    const payload = ticket.getPayload();
    if (!payload) {
      throw new Error('Token does not contain required user identifiers.');
    }
    return payload;
  } catch (error: any) {
    throw new HTTPException(401, {
      message: `Invalid Google token: ${error.message || error}`,
    });
  }
}

export async function signJwt(userId: string, email: string): Promise<string> {
  const secret = new TextEncoder().encode(env.jwt_secret);
  return new SignJWT({ email })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(secret);
}

export async function verifyJwt(token: string): Promise<{ sub: string; email: string }> {
  const secret = new TextEncoder().encode(env.jwt_secret);
  try {
    const { payload } = await jwtVerify(token, secret);
    return { sub: payload.sub as string, email: payload.email as string };
  } catch {
    throw new HTTPException(401, { message: 'Invalid or expired token.' });
  }
}
