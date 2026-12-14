import { getAuthUser } from '../lib/auth';

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const user = await getAuthUser(req);
    if (!user) {
      return res.status(401).json({ authenticated: false, user: null });
    }

    return res.status(200).json({ authenticated: true, user });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}
