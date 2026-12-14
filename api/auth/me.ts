import { getSessionUser } from '../../src/server/auth';

function parseCookies(cookieHeader: string): Record<string, string> {
  const list: Record<string, string> = {};
  if (!cookieHeader) return list;
  cookieHeader.split(';').forEach(cookie => {
    const parts = cookie.split('=');
    if (parts.length === 2) {
      list[parts[0].trim()] = decodeURIComponent(parts[1].trim());
    }
  });
  return list;
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const cookies = parseCookies(req.headers.cookie || '');
    const sessionId = cookies['dostluk_session'];

    if (!sessionId) {
      return res.status(401).json({ authenticated: false, user: null });
    }

    const user = await getSessionUser(sessionId);
    if (!user) {
      return res.status(401).json({ authenticated: false, user: null });
    }

    return res.status(200).json({ authenticated: true, user });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}
