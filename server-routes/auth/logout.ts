import { destroySession, getSessionCookieOptions } from '../../src/server/auth';
import { parseCookies } from '../lib/http';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const cookies = parseCookies(req.headers.cookie || '');
    const sessionId = cookies['dostluk_session'];

    if (sessionId) {
      await destroySession(sessionId);
    }

    const cookieOpts = getSessionCookieOptions(process.env.NODE_ENV === 'production');
    const secureAttribute = cookieOpts.secure ? '; Secure' : '';
    res.setHeader(
      'Set-Cookie',
      `dostluk_session=; HttpOnly; Path=${cookieOpts.path}; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=${cookieOpts.sameSite}${secureAttribute}`
    );

    return res.status(200).json({ success: true, message: 'Logged out successfully' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}
