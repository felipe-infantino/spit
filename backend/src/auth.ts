import { OAuth2Client } from 'google-auth-library';
import { HTTPException } from 'hono/http-exception';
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
