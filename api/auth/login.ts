import { db } from '../../src/lib/db';
import { createSession, getSessionCookieOptions, verifyPassword } from '../../src/server/auth';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const result = await db.execute({
      sql: 'SELECT * FROM users WHERE email = ?',
      args: [email]
    });

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = result.rows[0];
    const isValid = verifyPassword(password, user.password_hash as string);

    if (!isValid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const rawToken = await createSession(user.id as string);

    const isProd = process.env.NODE_ENV === 'production';
    const cookieOpts = getSessionCookieOptions(isProd);

    const cookieString = `dostluk_session=${rawToken}; HttpOnly; Path=${cookieOpts.path}; MaxAge=${cookieOpts.maxAge / 1000}; SameSite=${cookieOpts.sameSite}${cookieOpts.secure ? '; Secure' : ''}`;
    res.setHeader('Set-Cookie', cookieString);

    return res.status(200).json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        school_id: user.school_id,
        grade_level: user.grade_level,
        data_status: user.data_status
      }
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}
