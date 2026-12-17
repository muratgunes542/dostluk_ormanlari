import { db } from '../../src/lib/db';
import { createSession, getSessionCookieOptions, verifyPassword } from '../../src/server/auth';
import { isDemoVisible } from '../../src/server/demoEnvironment';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const cleanEmail = String(email).trim().toLowerCase();

    const userColumns = await db.execute('PRAGMA table_info(users)');
    const hasActiveColumn = userColumns.rows.some(column => column.name === 'is_active');
    let result = await db.execute({
      sql: `SELECT * FROM users WHERE LOWER(email) = LOWER(?) ${hasActiveColumn ? 'AND is_active = 1' : ''}`,
      args: [cleanEmail]
    });

    if(result.rows.length===0&&/^P-[A-Z0-9]{5}$/i.test(cleanEmail))result=await db.execute({
      sql:`SELECT u.* FROM users u JOIN students st ON st.user_id=u.id JOIN student_participant_map pm ON pm.student_id=st.id WHERE UPPER(pm.participant_code)=UPPER(?) ${hasActiveColumn ? 'AND u.is_active=1' : ''} LIMIT 1`,
      args:[cleanEmail]
    });

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = result.rows[0];
    const isValid = verifyPassword(String(password).trim(), user.password_hash as string);

    if (!isValid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    if(user.data_status==='DEMO'&&user.role!=='ADMIN'&&!await isDemoVisible())return res.status(401).json({error:'DEMO ortamı şu anda gizli.'});

    const rawToken = await createSession(user.id as string);

    const isProd = process.env.NODE_ENV === 'production';
    const cookieOpts = getSessionCookieOptions(isProd);

    const cookieString = `dostluk_session=${rawToken}; HttpOnly; Path=${cookieOpts.path}; Max-Age=${Math.floor(cookieOpts.maxAge / 1000)}; SameSite=${cookieOpts.sameSite}${cookieOpts.secure ? '; Secure' : ''}`;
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
    console.error('Login request failed:', err);
    return res.status(500).json({ error: 'Giriş hizmeti şu anda kullanılamıyor. Sunucu veya veritabanı bağlantısını kontrol edin.' });
  }
}
