// src/lib/db.ts
import { createClient } from "@libsql/client";
import path from "path";
var url = process.env.TURSO_DATABASE_URL || (process.env.NODE_ENV === "production" ? "" : "file:demo-preview.db");
if (!url) throw new Error("TURSO_DATABASE_URL must be configured in production.");
var authToken = process.env.TURSO_AUTH_TOKEN;
var databaseLabel = url.startsWith("file:") ? path.basename(url.slice("file:".length).split(/[?#]/, 1)[0]) : "remote libSQL database";
if (!process.env.TURSO_DATABASE_URL && process.env.NODE_ENV !== "test") {
  console.info(`[DB] Development database target: ${databaseLabel}`);
}
var db = createClient({
  url,
  authToken: authToken || void 0
});

// server-routes/health.ts
async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  try {
    await db.execute("SELECT 1");
    const fkRes = await db.execute("PRAGMA foreign_keys");
    const fkEnabled = fkRes.rows[0]?.foreign_keys === 1 || fkRes.rows[0]?.[0] === 1;
    const tableRes = await db.execute(`
      SELECT name FROM sqlite_master
      WHERE type='table' AND name IN ('users', 'schools', 'schema_migrations')
    `);
    const tables2 = tableRes.rows.map((r) => r.name);
    const hasRequiredTables = tables2.includes("users") && tables2.includes("schools");
    let migrationVersion = "unknown";
    try {
      const migRes = await db.execute("SELECT version FROM schema_migrations ORDER BY applied_at DESC LIMIT 1");
      if (migRes.rows.length > 0) {
        migrationVersion = migRes.rows[0].version;
      }
    } catch {
    }
    if (!hasRequiredTables) {
      return res.status(503).json({
        status: "degraded",
        database: "connected",
        schema: "incomplete",
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    return res.status(200).json({
      status: "healthy",
      database: "connected",
      databaseLabel,
      foreignKeys: fkEnabled ? "active" : "inactive",
      migrationVersion,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  } catch {
    return res.status(500).json({
      status: "unhealthy",
      error: "Database connection or health check failed",
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  }
}

// server-routes/demo-status.ts
async function handler2(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  try {
    const result = await db.execute("SELECT is_visible FROM demo_environment_settings WHERE id=1");
    res.setHeader?.("Cache-Control", "no-store");
    return res.status(200).json({ visible: Number(result.rows[0]?.is_visible ?? 1) === 1 });
  } catch {
    return res.status(200).json({ visible: true });
  }
}

// src/server/auth.ts
import crypto from "crypto";
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}
function verifyPassword(password, storedHash) {
  if (!storedHash) return false;
  const [salt, key] = storedHash.split(":");
  if (!salt || !key) return false;
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(key, "hex"));
}
async function createSession(userId) {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1e3).toISOString();
  await db.execute({
    sql: `INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)`,
    args: [crypto.randomUUID(), userId, tokenHash, expiresAt]
  });
  return rawToken;
}
function parseSessionExpiration(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  const raw = value.trim();
  const normalized = raw.includes("T") ? raw : raw.replace(" ", "T");
  const withTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized) ? normalized : `${normalized}Z`;
  const timestamp = Date.parse(withTimezone);
  return Number.isFinite(timestamp) ? timestamp : null;
}
async function getSessionUser(rawToken) {
  if (!rawToken) return null;
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const userColumns = await db.execute("PRAGMA table_info(users)");
  const hasActiveColumn = userColumns.rows.some((column) => column.name === "is_active");
  const res = await db.execute({
    sql: `
      SELECT u.id, u.name, u.email, u.role, u.school_id, u.grade_level, u.data_status,
             ${hasActiveColumn ? "u.is_active" : "1 AS is_active"}, s.expires_at
      FROM sessions s
      JOIN users u ON s.user_id = u.id
      WHERE s.token_hash = ?
    `,
    args: [tokenHash]
  });
  if (res.rows.length === 0) return null;
  const row = res.rows[0];
  if (Number(row.is_active) !== 1) {
    await db.execute({ sql: `DELETE FROM sessions WHERE token_hash = ?`, args: [tokenHash] });
    return null;
  }
  const expiresAt = parseSessionExpiration(row.expires_at);
  if (expiresAt === null || expiresAt <= Date.now()) {
    await db.execute({
      sql: `DELETE FROM sessions WHERE token_hash = ?`,
      args: [tokenHash]
    });
    return null;
  }
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    school_id: row.school_id,
    grade_level: row.grade_level || void 0,
    data_status: row.data_status
  };
}
async function destroySession(rawToken) {
  if (!rawToken) return;
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  await db.execute({
    sql: `DELETE FROM sessions WHERE token_hash = ?`,
    args: [tokenHash]
  });
}
function getSessionCookieOptions(isProduction) {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: "strict",
    path: "/",
    maxAge: 24 * 60 * 60 * 1e3
  };
}
function getVerifiedDataStatus(user) {
  if (!user || !user.data_status) return null;
  const status = user.data_status;
  if (status === "REAL" || status === "DEMO" || status === "SYNTHETIC" || status === "TEST") {
    return status;
  }
  return null;
}
async function getStudentIdForUser(userId) {
  if (!userId) return null;
  const res = await db.execute({
    sql: `SELECT id FROM students WHERE user_id = ? OR id = ? LIMIT 1`,
    args: [userId, userId]
  });
  if (res.rows.length === 0) return null;
  return res.rows[0].id;
}

// src/server/demoEnvironment.ts
async function isDemoVisible() {
  try {
    const result = await db.execute("SELECT is_visible FROM demo_environment_settings WHERE id=1");
    return Number(result.rows[0]?.is_visible ?? 1) === 1;
  } catch (error) {
    if (/no such table: demo_environment_settings/i.test(String(error?.message))) throw new Error("Bu veritaban\u0131nda 004_demo_environment migration\u2019\u0131 eksik.");
    throw error;
  }
}
async function demoVisibilityClause(alias) {
  return await isDemoVisible() ? "1=1" : `${alias}.data_status <> 'DEMO'`;
}

// server-routes/auth/login.ts
async function handler3(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const userColumns = await db.execute("PRAGMA table_info(users)");
    const hasActiveColumn = userColumns.rows.some((column) => column.name === "is_active");
    let result = await db.execute({
      sql: `SELECT * FROM users WHERE LOWER(email) = LOWER(?) ${hasActiveColumn ? "AND is_active = 1" : ""}`,
      args: [cleanEmail]
    });
    if (result.rows.length === 0 && /^P-[A-Z0-9]{5}$/i.test(cleanEmail)) result = await db.execute({
      sql: `SELECT u.* FROM users u JOIN students st ON st.user_id=u.id JOIN student_participant_map pm ON pm.student_id=st.id WHERE UPPER(pm.participant_code)=UPPER(?) ${hasActiveColumn ? "AND u.is_active=1" : ""} LIMIT 1`,
      args: [cleanEmail]
    });
    if (result.rows.length === 0) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    const user = result.rows[0];
    const isValid = verifyPassword(String(password).trim(), user.password_hash);
    if (!isValid) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    if (user.data_status === "DEMO" && user.role !== "ADMIN" && !await isDemoVisible()) return res.status(401).json({ error: "DEMO ortam\u0131 \u015Fu anda gizli." });
    const rawToken = await createSession(user.id);
    const isProd = process.env.NODE_ENV === "production";
    const cookieOpts = getSessionCookieOptions(isProd);
    const cookieString = `dostluk_session=${rawToken}; HttpOnly; Path=${cookieOpts.path}; Max-Age=${Math.floor(cookieOpts.maxAge / 1e3)}; SameSite=${cookieOpts.sameSite}${cookieOpts.secure ? "; Secure" : ""}`;
    res.setHeader("Set-Cookie", cookieString);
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
  } catch (err) {
    console.error("Login request failed:", err);
    return res.status(500).json({ error: "Giri\u015F hizmeti \u015Fu anda kullan\u0131lam\u0131yor. Sunucu veya veritaban\u0131 ba\u011Flant\u0131s\u0131n\u0131 kontrol edin." });
  }
}

// server-routes/lib/http.ts
function parseCookies(cookieHeader) {
  const list = {};
  if (!cookieHeader) return list;
  cookieHeader.split(";").forEach((cookie2) => {
    const parts = cookie2.split("=");
    if (parts.length === 2) {
      list[parts[0].trim()] = decodeURIComponent(parts[1].trim());
    }
  });
  return list;
}
function sendJson(res, status, data) {
  if (typeof res.status === "function") {
    res.status(status);
  } else {
    res.statusCode = status;
  }
  if (typeof res.json === "function") {
    res.json(data);
  } else {
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(data));
  }
}
function sendError(res, status, error) {
  sendJson(res, status, { error });
}

// server-routes/auth/logout.ts
async function handler4(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  try {
    const cookies = parseCookies(req.headers.cookie || "");
    const sessionId = cookies["dostluk_session"];
    if (sessionId) {
      await destroySession(sessionId);
    }
    const cookieOpts = getSessionCookieOptions(process.env.NODE_ENV === "production");
    const secureAttribute = cookieOpts.secure ? "; Secure" : "";
    res.setHeader(
      "Set-Cookie",
      `dostluk_session=; HttpOnly; Path=${cookieOpts.path}; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=${cookieOpts.sameSite}${secureAttribute}`
    );
    return res.status(200).json({ success: true, message: "Logged out successfully" });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

// server-routes/lib/auth.ts
async function getAuthUser(req) {
  const cookies = parseCookies(req.headers?.cookie);
  const sessionId = cookies["dostluk_session"];
  if (!sessionId) return null;
  return getSessionUser(sessionId);
}

// server-routes/auth/me.ts
async function handler5(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return res.status(401).json({ authenticated: false, user: null });
    }
    return res.status(200).json({ authenticated: true, user });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

// server-routes/auth/session.ts
async function handler6(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return res.status(401).json({ authenticated: false, user: null });
    }
    return res.status(200).json({ authenticated: true, user });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

// server-routes/lib/adminSecurity.ts
import { randomBytes, randomUUID } from "crypto";
async function getManagementUser(req) {
  const cookies = parseCookies(req.headers?.cookie);
  return getSessionUser(cookies["dostluk_session"]);
}
function canManageSchool(user, schoolId) {
  if (user.role === "ADMIN") return true;
  return user.role === "SCHOOL_ADMIN" && Boolean(user.school_id) && user.school_id === schoolId;
}
async function writeAudit(actorId, targetType, targetId, action, metadata = {}) {
  await db.execute({
    sql: `INSERT INTO audit_logs (id, actor_user_id, target_type, target_id, action, metadata_json) VALUES (?, ?, ?, ?, ?, ?)`,
    args: [randomUUID(), actorId, targetType, targetId, action, JSON.stringify(metadata)]
  });
}
function temporaryPassword() {
  return randomBytes(15).toString("base64url");
}

// server-routes/activities/catalog.ts
async function handler7(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const user = await getManagementUser(req);
  if (!user) return res.status(401).json({ error: "Oturum gerekli." });
  const onlyDemo = user.role === "DEMO_VIEWER";
  const visibility = await demoVisibilityClause("a");
  const [result, steps] = await Promise.all([db.execute({ sql: `SELECT a.id,a.code,a.core_id,c.name AS core_name,a.name,a.description,a.objective,a.duration_minutes,a.level,a.location,a.initial_curiosity,a.safety_notes,a.nature_ethics,a.backpack_items,a.day_number,a.data_status FROM activities a LEFT JOIN cores c ON c.id=a.core_id WHERE a.active=1 AND ${visibility} ${onlyDemo ? "AND a.data_status='DEMO'" : ""} ORDER BY a.day_number,a.name` }), db.execute(`SELECT st.id,st.activity_id,st.step_order,st.title,st.description,st.cycle_stage FROM activity_steps st JOIN activities a ON a.id=st.activity_id WHERE ${visibility} ORDER BY st.activity_id,st.step_order`)]);
  const stepsByActivity = /* @__PURE__ */ new Map();
  for (const step of steps.rows) {
    const list = stepsByActivity.get(String(step.activity_id)) || [];
    list.push(step);
    stepsByActivity.set(String(step.activity_id), list);
  }
  return res.status(200).json({ activities: result.rows.map((a) => ({ ...a, steps: stepsByActivity.get(String(a.id)) || [] })) });
}

// server-routes/activities/plans.ts
import { randomUUID as randomUUID2 } from "crypto";

// src/server/dataAuthorization.ts
async function getOwnStudentId(user) {
  if (user.role !== "STUDENT") return null;
  const res = await db.execute({
    sql: `SELECT id FROM students WHERE user_id = ? LIMIT 1`,
    args: [user.id]
  });
  return res.rows.length ? res.rows[0].id : null;
}
async function getTeacherId(user) {
  if (user.role !== "TEACHER") return null;
  const res = await db.execute({
    sql: `SELECT id FROM teachers WHERE user_id = ? LIMIT 1`,
    args: [user.id]
  });
  return res.rows.length ? res.rows[0].id : null;
}
async function canTeacherAccessStudent(user, studentId) {
  if (user.role === "ADMIN") return true;
  if (user.role !== "TEACHER" || !user.school_id || !studentId) return false;
  const teacherId = await getTeacherId(user);
  if (!teacherId) return false;
  const res = await db.execute({
    sql: `
      SELECT s.id
      FROM students s
      JOIN project_groups pg ON s.group_id = pg.id
      JOIN teachers t ON pg.teacher_id = t.id
      WHERE s.id = ? AND pg.school_id = ? AND t.id = ? AND t.user_id = ?
      LIMIT 1
    `,
    args: [studentId, user.school_id, teacherId, user.id]
  });
  return res.rows.length > 0;
}
async function canTeacherAccessGroup(user, groupId) {
  if (user.role === "ADMIN") return true;
  if (user.role !== "TEACHER" || !user.school_id || !groupId) return false;
  const teacherId = await getTeacherId(user);
  if (!teacherId) return false;
  const res = await db.execute({
    sql: `
      SELECT pg.id
      FROM project_groups pg
      JOIN teachers t ON pg.teacher_id = t.id
      WHERE pg.id = ? AND pg.school_id = ? AND t.id = ? AND t.user_id = ?
      LIMIT 1
    `,
    args: [groupId, user.school_id, teacherId, user.id]
  });
  return res.rows.length > 0;
}
async function canTeacherAccessSchool(user, schoolId) {
  if (user.role === "ADMIN") return true;
  if (user.role !== "TEACHER" || !schoolId) return false;
  const teacherId = await getTeacherId(user);
  if (!teacherId) return false;
  const res = await db.execute({
    sql: `
      SELECT pg.id
      FROM project_groups pg
      JOIN teachers t ON pg.teacher_id = t.id
      WHERE pg.school_id = ? AND t.id = ? AND t.user_id = ?
      LIMIT 1
    `,
    args: [schoolId, teacherId, user.id]
  });
  return res.rows.length > 0;
}
async function canReadStudentData(user, studentId) {
  if (user.role === "ADMIN") return true;
  if (user.role === "STUDENT") {
    const ownStudentId = await getOwnStudentId(user);
    return ownStudentId !== null && ownStudentId === studentId;
  }
  if (user.role === "TEACHER") return canTeacherAccessStudent(user, studentId);
  return false;
}
function isUnprivilegedRole(user) {
  return user.role === "DEMO_VIEWER" || user.role === "SCHOOL_ADMIN";
}

// server-routes/lib/databaseError.ts
function respondDatabaseError(scope, error, res) {
  const message = String(error?.message || "");
  console.error(`[${scope}_DB] Request failed`, { code: error?.code, message });
  if (/no such table: demo_environment_settings/i.test(message)) return res.status(503).json({ error: "Bu DB\u2019de 004_demo_environment migration\u2019\u0131 eksik; DEMO y\xF6netim ayar\u0131 kullan\u0131lam\u0131yor." });
  if (/no such table: demo_purge_previews/i.test(message)) return res.status(503).json({ error: "Bu DB\u2019de 005_demo_purge_previews migration\u2019\u0131 eksik; temizleme \xF6nizlemesi olu\u015Fturulam\u0131yor." });
  if (/no such table: activity_plans|no such table: audit_logs|no such column: .*is_active/i.test(message)) return res.status(503).json({ error: "Bu DB\u2019de 003_management_and_scheduling migration\u2019\u0131 eksik; y\xF6netim API\u2019si bu \u015Femayla \xE7al\u0131\u015Famaz." });
  if (/no such column: .*data_status/i.test(message)) return res.status(503).json({ error: "Bu DB\u2019de 002_rubric_data_status migration\u2019\u0131 eksik." });
  return res.status(500).json({ error: "Veritaban\u0131 iste\u011Fi ba\u015Far\u0131s\u0131z oldu. Sunucu logundaki SQL hata kayd\u0131n\u0131 inceleyin." });
}

// server-routes/activities/plans.ts
async function handler8(req, res) {
  const user = await getManagementUser(req);
  if (!user) return res.status(401).json({ error: "Oturum gerekli." });
  try {
    if (req.method === "GET") {
      const { from = "", to = "", schoolId: schoolId2 = "", teacherId: teacherId2 = "", groupId: groupId2 = "", status: status2 = "" } = req.query || {};
      const clauses = [];
      const args = [];
      clauses.push(await demoVisibilityClause("p"), await demoVisibilityClause("a"), await demoVisibilityClause("s"), await demoVisibilityClause("u"));
      clauses.push(`(g.id IS NULL OR ${await demoVisibilityClause("g")})`);
      if (user.role === "SCHOOL_ADMIN") {
        clauses.push("p.school_id=?");
        args.push(user.school_id);
      } else if (user.role === "TEACHER") {
        clauses.push("p.teacher_user_id=?");
        args.push(user.id);
      } else if (user.role === "DEMO_VIEWER") {
        clauses.push("p.data_status='DEMO'");
      } else if (user.role === "STUDENT") {
        return res.status(403).json({ error: "Takvim eri\u015Fimi yok." });
      }
      if (from) {
        clauses.push("p.ends_at>=?");
        args.push(from);
      }
      if (to) {
        clauses.push("p.starts_at<=?");
        args.push(to);
      }
      if (schoolId2 && user.role === "ADMIN") {
        clauses.push("p.school_id=?");
        args.push(schoolId2);
      }
      if (teacherId2 && user.role === "ADMIN") {
        clauses.push("p.teacher_user_id=?");
        args.push(teacherId2);
      }
      if (groupId2) {
        clauses.push("p.group_id=?");
        args.push(groupId2);
      }
      if (status2) {
        clauses.push("p.status=?");
        args.push(status2);
      }
      const rows = await db.execute({ sql: `SELECT p.*,a.name AS activity_name,a.code AS activity_code,s.name AS school_name,g.name AS group_name,u.name AS teacher_name FROM activity_plans p JOIN activities a ON a.id=p.activity_id JOIN schools s ON s.id=p.school_id LEFT JOIN project_groups g ON g.id=p.group_id JOIN users u ON u.id=p.teacher_user_id ${clauses.length ? "WHERE " + clauses.join(" AND ") : ""} ORDER BY p.starts_at LIMIT 1000`, args });
      return res.status(200).json({ plans: rows.rows });
    }
    if (!["ADMIN", "SCHOOL_ADMIN", "TEACHER"].includes(user.role)) return res.status(403).json({ error: "Planlama yetkiniz yok." });
    if (!["POST", "PUT", "PATCH"].includes(req.method)) return res.status(405).json({ error: "Method not allowed" });
    const b = req.body || {};
    const id = b.id || randomUUID2();
    if (req.method === "POST") {
      const start2 = Date.parse(b.startsAt), end2 = Date.parse(b.endsAt);
      if (!b.activityId || !b.schoolId || !Number.isFinite(start2) || !Number.isFinite(end2) || end2 <= start2) return res.status(400).json({ error: "Etkinlik, okul ve ge\xE7erli ba\u015Flang\u0131\xE7/biti\u015F zaman\u0131 gereklidir." });
      if (user.role === "SCHOOL_ADMIN" && b.schoolId !== user.school_id) return res.status(403).json({ error: "Ba\u015Fka okul i\xE7in plan olu\u015Fturulamaz." });
      const activeSchool = await db.execute({ sql: `SELECT is_active FROM schools WHERE id=?`, args: [b.schoolId] });
      if (!activeSchool.rows[0] || Number(activeSchool.rows[0].is_active) !== 1) return res.status(400).json({ error: "Aktif okul se\xE7ilmelidir." });
      if (user.role === "TEACHER" && (!b.groupId || !await canTeacherAccessGroup(user, b.groupId))) return res.status(403).json({ error: "Yaln\u0131zca yetkili grubunuz i\xE7in plan olu\u015Fturabilirsiniz." });
      const teacherId2 = user.role === "TEACHER" ? user.id : b.teacherUserId || user.id;
      const target = await db.execute({ sql: `SELECT id,school_id,role,is_active FROM users WHERE id=?`, args: [teacherId2] });
      if (!target.rows[0] || target.rows[0].role !== "TEACHER" || !target.rows[0].is_active || target.rows[0].school_id !== b.schoolId) return res.status(400).json({ error: "Sorumlu \xF6\u011Fretmen ayn\u0131 okulda aktif olmal\u0131d\u0131r." });
      if (b.groupId) {
        const group = await db.execute({ sql: `SELECT id,school_id FROM project_groups WHERE id=?`, args: [b.groupId] });
        if (!group.rows[0] || group.rows[0].school_id !== b.schoolId) return res.status(400).json({ error: "Grup se\xE7ilen okula ait olmal\u0131d\u0131r." });
      }
      const startsAt = new Date(start2).toISOString(), endsAt = new Date(end2).toISOString();
      const teacherCollision = await db.execute({ sql: `SELECT id FROM activity_plans WHERE teacher_user_id=? AND status!='IPTAL' AND starts_at<? AND ends_at>?`, args: [teacherId2, endsAt, startsAt] });
      if (teacherCollision.rows.length) return res.status(409).json({ error: "Sorumlu \xF6\u011Fretmen bu saat aral\u0131\u011F\u0131nda ba\u015Fka bir uygulamaya atanm\u0131\u015F.", conflictId: teacherCollision.rows[0].id });
      const collision = await db.execute({ sql: `SELECT id FROM activity_plans WHERE school_id=? AND status!='IPTAL' AND starts_at<? AND ends_at>?`, args: [b.schoolId, endsAt, startsAt] });
      if (collision.rows.length) return res.status(409).json({ error: "Bu okul i\xE7in saat aral\u0131\u011F\u0131nda ba\u015Fka etkinlik var.", conflictId: collision.rows[0].id });
      await db.execute({ sql: `INSERT INTO activity_plans(id,activity_id,school_id,group_id,teacher_user_id,assistant_name,participant_group,starts_at,ends_at,status,notes,data_status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`, args: [id, b.activityId, b.schoolId, b.groupId || null, teacherId2, b.assistantName || null, b.participantGroup || null, startsAt, endsAt, b.status || "PLANLANDI", b.notes || null, user.data_status] });
      await writeAudit(user.id, "activity_plan", id, "created", { school_id: b.schoolId, group_id: b.groupId || null });
      return res.status(201).json({ id });
    }
    if (!b.id) return res.status(400).json({ error: "Plan ID zorunludur." });
    const existing = await db.execute({ sql: `SELECT * FROM activity_plans WHERE id=?`, args: [b.id] });
    const p = existing.rows[0];
    if (!p) return res.status(404).json({ error: "Plan bulunamad\u0131." });
    if (user.role === "SCHOOL_ADMIN" && p.school_id !== user.school_id) return res.status(403).json({ error: "Ba\u015Fka okul plan\u0131 de\u011Fi\u015Ftirilemez." });
    if (user.role === "TEACHER" && (p.teacher_user_id !== user.id || !p.group_id || !await canTeacherAccessGroup(user, p.group_id))) return res.status(403).json({ error: "Bu plan\u0131 de\u011Fi\u015Ftirme yetkiniz yok." });
    const status = b.status;
    if (status && !["PLANLANDI", "DEVAM_EDIYOR", "TAMAMLANDI", "IPTAL"].includes(status)) return res.status(400).json({ error: "Ge\xE7ersiz durum." });
    const schoolId = b.schoolId ?? p.school_id, activityId = b.activityId ?? p.activity_id, groupId = b.groupId === void 0 ? p.group_id : b.groupId, teacherId = b.teacherUserId ?? p.teacher_user_id;
    if (user.role === "TEACHER" && (schoolId !== p.school_id || teacherId !== user.id || groupId !== p.group_id)) return res.status(403).json({ error: "\xD6\u011Fretmen plan\u0131n okul, sorumlu ve grup ili\u015Fkisini de\u011Fi\u015Ftiremez." });
    if (user.role === "SCHOOL_ADMIN" && schoolId !== user.school_id) return res.status(403).json({ error: "Ba\u015Fka okul i\xE7in plan g\xFCncellenemez." });
    const startMs = b.startsAt ? Date.parse(b.startsAt) : Date.parse(String(p.starts_at)), endMs = b.endsAt ? Date.parse(b.endsAt) : Date.parse(String(p.ends_at));
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return res.status(400).json({ error: "Ge\xE7erli tarih aral\u0131\u011F\u0131 girin; biti\u015F ba\u015Flang\u0131\xE7tan sonra olmal\u0131d\u0131r." });
    const school = await db.execute({ sql: `SELECT is_active FROM schools WHERE id=?`, args: [schoolId] });
    if (!school.rows[0] || Number(school.rows[0].is_active) !== 1) return res.status(400).json({ error: "Aktif okul se\xE7ilmelidir." });
    const activity = await db.execute({ sql: `SELECT id FROM activities WHERE id=?`, args: [activityId] });
    if (!activity.rows.length) return res.status(400).json({ error: "Etkinlik bulunamad\u0131." });
    const teacher = await db.execute({ sql: `SELECT id,school_id,role,is_active FROM users WHERE id=?`, args: [teacherId] });
    if (!teacher.rows[0] || teacher.rows[0].role !== "TEACHER" || Number(teacher.rows[0].is_active) !== 1 || teacher.rows[0].school_id !== schoolId) return res.status(400).json({ error: "Sorumlu \xF6\u011Fretmen ayn\u0131 okulda aktif olmal\u0131d\u0131r." });
    if (groupId) {
      const group = await db.execute({ sql: `SELECT id,school_id FROM project_groups WHERE id=?`, args: [groupId] });
      if (!group.rows[0] || group.rows[0].school_id !== schoolId) return res.status(400).json({ error: "Grup se\xE7ilen okula ait olmal\u0131d\u0131r." });
      if (user.role === "TEACHER" && !await canTeacherAccessGroup(user, String(groupId))) return res.status(403).json({ error: "Gruba eri\u015Fim yetkiniz yok." });
    }
    const start = new Date(startMs).toISOString(), end = new Date(endMs).toISOString();
    if ((status ?? String(p.status)) !== "IPTAL") {
      const teacherCollision = await db.execute({ sql: `SELECT id FROM activity_plans WHERE teacher_user_id=? AND id!=? AND status!='IPTAL' AND starts_at<? AND ends_at>?`, args: [teacherId, b.id, end, start] });
      if (teacherCollision.rows.length) return res.status(409).json({ error: "Sorumlu \xF6\u011Fretmen bu saatte ba\u015Fka bir uygulamaya atanm\u0131\u015F.", conflictId: teacherCollision.rows[0].id });
      const collision = await db.execute({ sql: `SELECT id FROM activity_plans WHERE school_id=? AND id!=? AND status!='IPTAL' AND starts_at<? AND ends_at>?`, args: [schoolId, b.id, end, start] });
      if (collision.rows.length) return res.status(409).json({ error: "Okul takviminde saat \xE7ak\u0131\u015Fmas\u0131 var.", conflictId: collision.rows[0].id });
    }
    await db.execute({ sql: `UPDATE activity_plans SET activity_id=?,school_id=?,group_id=?,teacher_user_id=?,starts_at=?,ends_at=?,status=COALESCE(?,status),notes=COALESCE(?,notes),completion_notes=COALESCE(?,completion_notes),updated_at=CURRENT_TIMESTAMP WHERE id=?`, args: [activityId, schoolId, groupId || null, teacherId, start, end, status ?? null, b.notes ?? null, b.completionNotes ?? null, b.id] });
    await writeAudit(user.id, "activity_plan", b.id, "updated", { status: status || null, school_id: schoolId, group_id: groupId || null });
    return res.status(200).json({ success: true });
  } catch (error) {
    return respondDatabaseError("ACTIVITY_PLANS", error, res);
  }
}

// server-routes/admin/activities.ts
import { randomUUID as randomUUID3 } from "crypto";
async function handler9(req, res) {
  const user = await getManagementUser(req);
  if (!user) return res.status(401).json({ error: "Oturum gerekli." });
  if (user.role !== "ADMIN") return res.status(403).json({ error: "Katalog y\xF6netimi yaln\u0131zca ADMIN yetkisindedir." });
  try {
    if (req.method === "GET") {
      const { includeInactive = "" } = req.query || {};
      const visibility = await demoVisibilityClause("a");
      const result = await db.execute({ sql: `SELECT a.*,c.name AS core_name FROM activities a LEFT JOIN cores c ON c.id=a.core_id WHERE ${visibility} ${includeInactive === "true" ? "" : "AND a.active=1"} ORDER BY a.day_number,a.name` });
      const steps = await db.execute({ sql: `SELECT st.* FROM activity_steps st JOIN activities a ON a.id=st.activity_id WHERE ${visibility} ORDER BY st.activity_id,st.step_order` });
      return res.status(200).json({ activities: result.rows, steps: steps.rows });
    }
    if (!["POST", "PUT", "PATCH"].includes(req.method)) return res.status(405).json({ error: "Method not allowed" });
    const b = req.body || {};
    const required = ["code", "coreId", "name", "description", "objective", "level", "location", "initialCuriosity", "safetyNotes", "natureEthics"];
    if (req.method === "POST" && required.some((k) => !String(b[k] || "").trim())) return res.status(400).json({ error: "Zorunlu katalog alanlar\u0131 eksik." });
    if (b.level && !["5-6", "7-8"].includes(b.level)) return res.status(400).json({ error: "Seviye 5-6 veya 7-8 olmal\u0131d\u0131r." });
    const id = b.id || randomUUID3();
    if (req.method === "POST") {
      const duration = Number(b.durationMinutes), day = Number(b.dayNumber || 1);
      if (!Number.isInteger(duration) || duration < 1 || duration > 1440 || !Number.isInteger(day) || day < 1 || day > 5) return res.status(400).json({ error: "S\xFCre veya g\xFCn ge\xE7ersiz." });
      await db.execute({ sql: `INSERT INTO activities(id,code,core_id,name,description,objective,level,duration_minutes,location,initial_curiosity,safety_notes,nature_ethics,backpack_items,day_number,active,data_status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?)`, args: [id, b.code.trim(), b.coreId, b.name.trim(), b.description.trim(), b.objective.trim(), b.level, duration, b.location.trim(), b.initialCuriosity.trim(), b.safetyNotes.trim(), b.natureEthics.trim(), JSON.stringify(Array.isArray(b.materials) ? b.materials : []), day, b.dataStatus || "DEMO"] });
      await writeAudit(user.id, "activity", id, "created");
    } else {
      if (!b.id) return res.status(400).json({ error: "Etkinlik ID zorunludur." });
      if (b.durationMinutes !== void 0 && (!Number.isInteger(Number(b.durationMinutes)) || Number(b.durationMinutes) < 1 || Number(b.durationMinutes) > 1440)) return res.status(400).json({ error: "S\xFCre 1\u20131440 dakika aras\u0131nda tam say\u0131 olmal\u0131d\u0131r." });
      if (b.dayNumber !== void 0 && (!Number.isInteger(Number(b.dayNumber)) || Number(b.dayNumber) < 1 || Number(b.dayNumber) > 5)) return res.status(400).json({ error: "Program g\xFCn\xFC 1\u20135 aras\u0131nda olmal\u0131d\u0131r." });
      if (b.code !== void 0 && !String(b.code).trim()) return res.status(400).json({ error: "Etkinlik kodu bo\u015F olamaz." });
      if (b.isActive === false) {
        await db.execute({ sql: `UPDATE activities SET active=0 WHERE id=?`, args: [id] });
      } else {
        const allowed = /* @__PURE__ */ new Set(["code", "core_id", "name", "description", "objective", "location", "initial_curiosity", "safety_notes", "nature_ethics", "backpack_items", "duration_minutes", "level", "day_number", "active"]);
        const fields = [];
        const args = [];
        const mapping = { code: "code", coreId: "core_id", name: "name", description: "description", objective: "objective", location: "location", initialCuriosity: "initial_curiosity", safetyNotes: "safety_notes", natureEthics: "nature_ethics", materials: "backpack_items", durationMinutes: "duration_minutes", level: "level", dayNumber: "day_number", isActive: "active" };
        for (const [input, column] of Object.entries(mapping)) if (b[input] !== void 0 && allowed.has(column)) {
          fields.push(`${column}=?`);
          args.push(input === "materials" ? JSON.stringify(b[input]) : input === "isActive" ? Number(Boolean(b[input])) : input === "durationMinutes" || input === "dayNumber" ? Number(b[input]) : b[input]);
        }
        if (fields.length) await db.execute({ sql: `UPDATE activities SET ${fields.join(",")} WHERE id=?`, args: [...args, id] });
      }
      if (Array.isArray(b.steps)) {
        await db.execute({ sql: `DELETE FROM activity_steps WHERE activity_id=?`, args: [id] });
        for (const [index, step] of b.steps.entries()) await db.execute({ sql: `INSERT INTO activity_steps(id,activity_id,step_order,title,description,cycle_stage) VALUES(?,?,?,?,?,?)`, args: [randomUUID3(), id, index + 1, String(step.title || ""), String(step.description || ""), String(step.cycleStage || "KESFET")] });
      }
      await writeAudit(user.id, "activity", id, b.isActive === false ? "deactivated" : "updated");
    }
    return res.status(req.method === "POST" ? 201 : 200).json({ success: true, id });
  } catch (e) {
    if (String(e?.message || "").includes("UNIQUE")) return res.status(409).json({ error: "Etkinlik kodu kullan\u0131mda." });
    return res.status(500).json({ error: "Etkinlik i\u015Flemi tamamlanamad\u0131." });
  }
}

// server-routes/admin/demo-audit.ts
async function handler10(req, res) {
  const user = await getManagementUser(req);
  if (!user) return res.status(401).json({ error: "Oturum gerekli." });
  if (user.role !== "ADMIN") return res.status(403).json({ error: "Yaln\u0131zca ADMIN." });
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  try {
    const result = await db.execute(`SELECT a.id,a.action,a.metadata_json,a.created_at,u.name AS actor_name FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_user_id WHERE a.target_type IN ('demo_data','demo_environment') ORDER BY a.created_at DESC LIMIT 50`);
    return res.status(200).json({ audit: result.rows });
  } catch (e) {
    console.error("[DEMO_AUDIT_DB] Audit history query failed", { code: e?.code, message: e?.message });
    return res.status(503).json({ error: "Denetim ge\xE7mi\u015Fi okunamad\u0131. Gerekli \u015Fema migration\u2019lar\u0131n\u0131n uygulanm\u0131\u015F oldu\u011Funu kontrol edin." });
  }
}

// server-routes/admin/demo-data.ts
import { createHash, randomBytes as randomBytes2, randomUUID as randomUUID4 } from "crypto";
var tables = ["measurements", "observations", "predictions", "questions", "reflections", "rubric_scores", "instructor_observations", "map_points", "activity_plans", "students", "project_groups", "teachers", "activities", "users", "schools"];
var purgeOrder = ["measurements", "observations", "predictions", "questions", "reflections", "rubric_scores", "instructor_observations", "map_points", "activity_plans", "students", "project_groups", "teachers", "activities", "users", "schools"];
var confirmationText = "DEMO VER\u0130LER\u0130N\u0130 KALICI OLARAK TEM\u0130ZLE";
var protectedStudent = (alias) => `${alias}.data_status<>'DEMO' OR EXISTS (SELECT 1 FROM questions q WHERE q.student_id=${alias}.id AND q.data_status<>'DEMO') OR EXISTS (SELECT 1 FROM predictions p WHERE p.student_id=${alias}.id AND p.data_status<>'DEMO') OR EXISTS (SELECT 1 FROM observations o WHERE o.student_id=${alias}.id AND o.data_status<>'DEMO') OR EXISTS (SELECT 1 FROM rubric_scores r WHERE r.student_id=${alias}.id AND r.data_status<>'DEMO') OR EXISTS (SELECT 1 FROM reflections r WHERE r.student_id=${alias}.id AND r.data_status<>'DEMO') OR EXISTS (SELECT 1 FROM instructor_observations i WHERE i.student_id=${alias}.id AND i.data_status<>'DEMO')`;
function purgeGuard(table) {
  if (table === "students") return ` AND NOT (${protectedStudent("students")})`;
  if (table === "users") return ` AND role <> 'ADMIN' AND NOT EXISTS (SELECT 1 FROM students st WHERE st.user_id=users.id AND (${protectedStudent("st")})) AND NOT EXISTS (SELECT 1 FROM teachers t WHERE t.user_id=users.id AND (t.data_status<>'DEMO' OR EXISTS (SELECT 1 FROM project_groups g WHERE g.teacher_id=t.id AND g.data_status<>'DEMO') OR EXISTS (SELECT 1 FROM activity_plans p WHERE p.teacher_user_id=users.id AND p.data_status<>'DEMO'))) AND NOT EXISTS (SELECT 1 FROM activity_plans p WHERE p.teacher_user_id=users.id AND p.data_status<>'DEMO')`;
  if (table === "schools") return ` AND NOT EXISTS (SELECT 1 FROM users u WHERE u.school_id=schools.id AND (u.data_status<>'DEMO' OR u.role='ADMIN' OR EXISTS (SELECT 1 FROM activity_plans p WHERE p.teacher_user_id=u.id AND p.data_status<>'DEMO') OR EXISTS (SELECT 1 FROM teachers t JOIN project_groups tg ON tg.teacher_id=t.id WHERE t.user_id=u.id AND tg.data_status<>'DEMO'))) AND NOT EXISTS (SELECT 1 FROM project_groups g WHERE g.school_id=schools.id AND (g.data_status<>'DEMO' OR EXISTS (SELECT 1 FROM students st WHERE st.group_id=g.id AND (${protectedStudent("st")})) OR EXISTS (SELECT 1 FROM activity_plans pg WHERE pg.group_id=g.id AND pg.data_status<>'DEMO'))) AND NOT EXISTS (SELECT 1 FROM map_points m WHERE m.school_id=schools.id AND m.data_status<>'DEMO') AND NOT EXISTS (SELECT 1 FROM activity_plans p WHERE p.school_id=schools.id AND p.data_status<>'DEMO')`;
  if (table === "project_groups") return ` AND NOT EXISTS (SELECT 1 FROM students st WHERE st.group_id=project_groups.id AND (${protectedStudent("st")})) AND NOT EXISTS (SELECT 1 FROM activity_plans p WHERE p.group_id=project_groups.id AND p.data_status<>'DEMO')`;
  if (table === "activities") return " AND NOT EXISTS (SELECT 1 FROM activity_plans p WHERE p.activity_id=activities.id AND p.data_status<>'DEMO') AND NOT EXISTS (SELECT 1 FROM questions q WHERE q.activity_id=activities.id AND q.data_status<>'DEMO') AND NOT EXISTS (SELECT 1 FROM predictions p WHERE p.activity_id=activities.id AND p.data_status<>'DEMO') AND NOT EXISTS (SELECT 1 FROM observations o WHERE o.activity_id=activities.id AND o.data_status<>'DEMO') AND NOT EXISTS (SELECT 1 FROM rubric_scores r WHERE r.activity_id=activities.id AND r.data_status<>'DEMO') AND NOT EXISTS (SELECT 1 FROM reflections r WHERE r.activity_id=activities.id AND r.data_status<>'DEMO') AND NOT EXISTS (SELECT 1 FROM instructor_observations i WHERE i.activity_id=activities.id AND i.data_status<>'DEMO')";
  return "";
}
async function counts(client = db) {
  const output = {};
  for (const table of tables) {
    const result = await client.execute(`SELECT COUNT(*) AS count FROM ${table} WHERE data_status='DEMO'${purgeGuard(table)}`);
    output[table] = Number(result.rows[0]?.count || 0);
  }
  return output;
}
async function realFingerprint(client = db) {
  const hash = createHash("sha256");
  for (const table of tables) {
    const result = await client.execute(`SELECT * FROM ${table} WHERE data_status='REAL' ORDER BY id`);
    for (const row of result.rows) hash.update(`${table}\0${JSON.stringify(row)}
`);
  }
  return hash.digest("hex");
}
async function handler11(req, res) {
  const user = await getManagementUser(req);
  if (!user) return res.status(401).json({ error: "Oturum gerekli." });
  if (user.role !== "ADMIN") return res.status(403).json({ error: "Bu i\u015Flem yaln\u0131zca ADMIN yetkisindedir." });
  let activeTx = null;
  try {
    await db.execute("SELECT is_visible FROM demo_environment_settings WHERE id=1");
    if (req.method === "GET") {
      const current = await db.execute("SELECT is_visible,updated_at FROM demo_environment_settings WHERE id=1");
      const tableCounts = await counts();
      const token2 = randomBytes2(24).toString("hex");
      await db.execute({ sql: "INSERT INTO demo_purge_previews(token_hash,actor_user_id,counts_json,expires_at) VALUES(?,?,?,?)", args: [createHash("sha256").update(token2).digest("hex"), user.id, JSON.stringify(tableCounts), Date.now() + 5 * 6e4] });
      return res.status(200).json({ dataStatus: "DEMO", visibility: current.rows[0]?.is_visible === 1 ? "VISIBLE" : "HIDDEN", counts: tableCounts, confirmationToken: token2, confirmationExpiresInSeconds: 300, confirmationText });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
    const action = String(req.body?.action || "");
    if (action === "hide" || action === "show") {
      const visible = action === "show" ? 1 : 0;
      await db.execute({ sql: "UPDATE demo_environment_settings SET is_visible=?,updated_by=?,updated_at=CURRENT_TIMESTAMP WHERE id=1", args: [visible, user.id] });
      await db.execute({ sql: "INSERT INTO audit_logs (id,actor_user_id,target_type,target_id,action,metadata_json) VALUES (?,?,?,?,?,?)", args: [randomUUID4(), user.id, "demo_environment", "1", action === "hide" ? "HIDE_DEMO" : "SHOW_DEMO", JSON.stringify({ visibility: visible ? "VISIBLE" : "HIDDEN" })] });
      return res.status(200).json({ visibility: visible ? "VISIBLE" : "HIDDEN" });
    }
    if (action !== "purge") return res.status(400).json({ error: "Ge\xE7ersiz i\u015Flem." });
    if (process.env.NODE_ENV === "production" && (process.env.ENABLE_DEMO_PURGE !== "true" || process.env.DEMO_PURGE_SECURITY_APPROVAL !== "true")) return res.status(403).json({ error: "Production ortam\u0131nda DEMO temizleme varsay\u0131lan olarak kapal\u0131d\u0131r; ayr\u0131 g\xFCvenlik onay\u0131 etkinle\u015Ftirilmemi\u015F." });
    if (req.body?.confirmationText !== confirmationText || req.body?.confirmAgain !== true) return res.status(400).json({ error: "Y\xF6netici onay\u0131 ve tekrar do\u011Frulama gerekli." });
    activeTx = await db.transaction("write");
    const token = String(req.body?.confirmationToken || "");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const preview = await activeTx.execute({ sql: "SELECT actor_user_id,counts_json,expires_at,used_at FROM demo_purge_previews WHERE token_hash=?", args: [tokenHash] });
    const confirmation = preview.rows[0];
    if (!confirmation || confirmation.actor_user_id !== user.id || confirmation.used_at || Number(confirmation.expires_at) < Date.now()) {
      await activeTx.rollback();
      activeTx = null;
      return res.status(409).json({ error: "\xD6nizleme s\xFCresi doldu veya daha \xF6nce kullan\u0131ld\u0131. Say\u0131mlar\u0131 yenileyip tekrar onaylay\u0131n." });
    }
    const approvedCounts = JSON.parse(String(confirmation.counts_json));
    const fresh = await counts(activeTx);
    if (JSON.stringify(fresh) !== JSON.stringify(approvedCounts)) {
      await activeTx.execute({ sql: "UPDATE demo_purge_previews SET used_at=CURRENT_TIMESTAMP WHERE token_hash=? AND used_at IS NULL", args: [tokenHash] });
      await activeTx.commit();
      activeTx = null;
      return res.status(409).json({ error: "Kay\u0131t say\u0131lar\u0131 de\u011Fi\u015Fti. Yeni \xF6nizleme al\u0131n." });
    }
    const consumed = await activeTx.execute({ sql: "UPDATE demo_purge_previews SET used_at=CURRENT_TIMESTAMP WHERE token_hash=? AND used_at IS NULL", args: [tokenHash] });
    if (Number(consumed.rowsAffected) !== 1) throw new Error("Confirmation token replayed");
    const beforeReal = await realFingerprint(activeTx);
    const statements = [];
    for (const table of purgeOrder) statements.push({ sql: `DELETE FROM ${table} WHERE data_status='DEMO'${purgeGuard(table)}`, args: [] });
    statements.push({ sql: "INSERT INTO audit_logs (id,actor_user_id,target_type,target_id,action,metadata_json) VALUES (?,?,?,?,?,?)", args: [randomUUID4(), user.id, "demo_data", null, "PURGE_DEMO", JSON.stringify({ counts: fresh })] });
    await activeTx.batch(statements);
    const afterReal = await realFingerprint(activeTx);
    if (JSON.stringify(beforeReal) !== JSON.stringify(afterReal)) throw new Error("REAL record invariant failed; transaction rolled back");
    await activeTx.commit();
    activeTx = null;
    return res.status(200).json({ message: "DEMO kay\u0131tlar\u0131 temizlendi.", deletedCounts: fresh, realRecordsUnchanged: true });
  } catch (error) {
    if (activeTx) {
      try {
        await activeTx.rollback();
      } catch {
      }
      activeTx = null;
    }
    console.error("[DEMO_ADMIN_DB] DEMO administration request failed", { code: error?.code, message: error?.message });
    const message = String(error?.message || "");
    if (/no such table: demo_environment_settings/i.test(message)) return res.status(503).json({ error: "Bu veritaban\u0131nda 004_demo_environment migration\u2019\u0131 eksik. demo-preview veritaban\u0131nda migration\u2019lar\u0131 s\u0131ras\u0131yla uygulay\u0131n." });
    if (/no such table: demo_purge_previews/i.test(message)) return res.status(503).json({ error: "Bu veritaban\u0131nda 005_demo_purge_previews migration\u2019\u0131 eksik. demo-preview veritaban\u0131nda migration\u2019lar\u0131 s\u0131ras\u0131yla uygulay\u0131n." });
    if (/no such column: .*is_active/i.test(message)) return res.status(503).json({ error: "Bu veritaban\u0131nda 003_management_and_scheduling migration\u2019\u0131 eksik." });
    if (/foreign key constraint failed/i.test(message)) return res.status(409).json({ error: "DEMO kay\u0131tlar\u0131na ba\u011Fl\u0131 DEMO d\u0131\u015F\u0131 kay\u0131t bulundu. Korunan kay\u0131t nedeniyle i\u015Flem geri al\u0131nd\u0131." });
    return res.status(500).json({ error: "DEMO i\u015Flemi veritaban\u0131 hatas\u0131 nedeniyle tamamlanamad\u0131; temizleme transaction\u0131 geri al\u0131nd\u0131. Sunucu kayd\u0131ndaki [DEMO_ADMIN_DB] sat\u0131r\u0131n\u0131 inceleyin." });
  }
}

// src/services/mockDataService.ts
var MOCK_CORES = [
  {
    id: "core-001",
    code: "TREE",
    name: "Benim A\u011Fac\u0131m",
    description: "Bir canl\u0131y\u0131 ve \xE7evresini bilimsel g\xF6zlem ve \xF6l\xE7\xFCmlerle ara\u015Ft\u0131r\u0131r\u0131z.",
    central_question: "Bir canl\u0131y\u0131 ve \xE7evresini nas\u0131l ara\u015Ft\u0131r\u0131r\u0131m?",
    icon_name: "TreeDeciduous"
  },
  {
    id: "core-002",
    code: "QUADRAT",
    name: "Bir Metrekarede Ya\u015Fam",
    description: "K\xFC\xE7\xFCk bir alandaki biyo\xE7e\u015Fitlili\u011Fi ve canl\u0131-cans\u0131z etkile\u015Fimini inceleriz.",
    central_question: "K\xFC\xE7\xFCk bir alanda ne kadar ya\u015Fam ve \xE7e\u015Fitlilik var?",
    icon_name: "Grid"
  },
  {
    id: "core-003",
    code: "SOIL",
    name: "Topra\u011F\u0131n Haf\u0131zas\u0131",
    description: "Topra\u011F\u0131n nem, s\u0131cakl\u0131k, doku ve su tutma \xF6zelliklerini \xF6l\xE7eriz.",
    central_question: "Topra\u011F\u0131n \xF6zelliklerini nas\u0131l \xF6l\xE7ebiliriz?",
    icon_name: "Mountain"
  },
  {
    id: "core-004",
    code: "WATER",
    name: "Suyun Yolculu\u011Fu",
    description: "Suyun ak\u0131\u015F\u0131n\u0131, toprakta tutunmas\u0131n\u0131 ve bitki \xF6rt\xFCs\xFCyle ili\u015Fkisini ara\u015Ft\u0131r\u0131r\u0131z.",
    central_question: "Su do\u011Fada nas\u0131l hareket ediyor?",
    icon_name: "Droplets"
  },
  {
    id: "core-005",
    code: "LIGHT",
    name: "I\u015F\u0131\u011F\u0131n \u0130zinde",
    description: "G\xFCne\u015F \u0131\u015F\u0131\u011F\u0131n\u0131n g\xF6lge boyu, buharla\u015Fma ve yaprak yap\u0131s\u0131na etkisini analiz ederiz.",
    central_question: "I\u015F\u0131k \xE7evresel ko\u015Fullar\u0131 nas\u0131l etkiliyor?",
    icon_name: "Sun"
  }
];
var MOCK_LEARNING_DIMENSIONS = [
  { id: "dim-1", code: "OBS", name: "Bilimsel G\xF6zlem", description: "Do\u011Fadaki ayr\u0131nt\u0131lar\u0131 fark etme ve nitel tan\u0131mlama" },
  { id: "dim-2", code: "INQ", name: "Bilimsel Sorgulama", description: "A\xE7\u0131k, \xF6l\xE7\xFClebilir ve ara\u015Ft\u0131r\u0131labilir sorular sorma" },
  { id: "dim-3", code: "MEA", name: "\xD6l\xE7me ve Veri Toplama", description: "Uygun ara\xE7larla nicel de\u011Ferler elde etme" },
  { id: "dim-4", code: "EXP", name: "Bilimsel Deney/Ara\u015Ft\u0131rma", description: "De\u011Fi\u015Fkenleri belirleme ve kontroll\xFC deney tasarlama" },
  { id: "dim-5", code: "REC", name: "Bilimsel Kay\u0131t ve Okuryazarl\u0131k", description: "Verileri tablo, \xE7izim ve dijital ortama kaydetme" },
  { id: "dim-6", code: "CMP", name: "Veriyi Kar\u015F\u0131la\u015Ft\u0131rma ve Yorumlama", description: "De\u011Fi\u015Fkenler aras\u0131 ili\u015Fkiyi inceleme ve grafikle\u015Ftirme" },
  { id: "dim-7", code: "MAP", name: "Mek\xE2nsal D\xFC\u015F\xFCnme ve Haritalama", description: "Verileri co\u011Frafi koordinat ve katmanlarla e\u015Fle\u015Ftirme" },
  { id: "dim-8", code: "COM", name: "Bilimsel \u0130leti\u015Fim ve \u0130\u015F Birli\u011Fi", description: "Bulgular\u0131 kan\u0131tla sunma ve grupla payla\u015Fma" },
  { id: "dim-9", code: "REF", name: "Yans\u0131tma ve Yeni Soru Geli\u015Ftirme", description: "Sonu\xE7tan yeni merak ve ara\u015Ft\u0131rma sorular\u0131 t\xFCretme" }
];

// src/server/seedDemoData.ts
var groups = ["A\u011Fa\xE7 Ara\u015Ft\u0131rmac\u0131lar\u0131", "Toprak Ka\u015Fifleri", "Su ve I\u015F\u0131k Ekibi"];
var names = ["\xD6rnek Kat\u0131l\u0131mc\u0131 01", "\xD6rnek Kat\u0131l\u0131mc\u0131 02", "\xD6rnek Kat\u0131l\u0131mc\u0131 03", "\xD6rnek Kat\u0131l\u0131mc\u0131 04"];
var demoPassword = "DemoOnly#2026!";
var activities = [
  ["DEMO-ACT-01", "A\u011Fac\u0131n kimlik kart\u0131", "G\xF6vde \xE7evresini ve a\u011Fac\u0131n \xF6zelliklerini kaydet.", "core-001"],
  ["DEMO-ACT-02", "G\xF6lgeyi \xF6l\xE7\xFCyoruz", "G\xF6lge boyunu ve \u0131\u015F\u0131k ko\u015Fullar\u0131n\u0131 kar\u015F\u0131la\u015Ft\u0131r.", "core-005"],
  ["DEMO-ACT-03", "Bir metrekarede ya\u015Fam", "\xD6rnek alandaki canl\u0131 ve cans\u0131z unsurlar\u0131 say.", "core-002"],
  ["DEMO-ACT-04", "Toprak ara\u015Ft\u0131rmas\u0131", "Toprak nemi ve dokusunu \xF6l\xE7.", "core-003"],
  ["DEMO-ACT-05", "Suyun izini s\xFCr", "Ya\u011F\u0131\u015F sonras\u0131 suyun hareketini g\xF6zlemle.", "core-004"],
  ["DEMO-ACT-06", "Bulgular\u0131 payla\u015F", "\xD6l\xE7\xFCmleri kar\u015F\u0131la\u015Ft\u0131r\u0131p yeni ara\u015Ft\u0131rma sorusu yaz.", "core-001"]
];
async function seedDemoData() {
  const target = process.env.TURSO_DATABASE_URL || "";
  if (process.env.ENABLE_DEMO_DATA !== "true" || process.env.DEMO_SEED_TARGET !== target) throw new Error("Demo seed i\xE7in ENABLE_DEMO_DATA=true ve hedef veritaban\u0131 DEMO_SEED_TARGET ile a\xE7\u0131k\xE7a do\u011Frulanmal\u0131d\u0131r.");
  if (/(?:^|[:\\/])local\.db(?:\.backup.*)?$/i.test(target)) throw new Error("local.db ve yedekleri DEMO seed hedefi olamaz.");
  if (process.env.NODE_ENV === "production" && (process.env.DEMO_SEED_SECURITY_APPROVAL !== "true" || process.env.DEMO_SEED_PRODUCTION_CONFIRM !== "true")) throw new Error("Production seed i\xE7in ayr\u0131 g\xFCvenlik onay\u0131 gerekir.");
  const current = await db.execute(`SELECT id FROM users WHERE role='ADMIN' LIMIT 1`);
  const adminBefore = current.rows[0]?.id || null;
  const sqls = [];
  const add = (sql, args = []) => sqls.push({ sql, args });
  for (const core of MOCK_CORES) add(`INSERT OR IGNORE INTO cores(id,code,name,description,central_question,icon_name) VALUES(?,?,?,?,?,?)`, [core.id, core.code, core.name, core.description, core.central_question, core.icon_name]);
  for (const dimension of MOCK_LEARNING_DIMENSIONS) add(`INSERT OR IGNORE INTO learning_dimensions(id,code,name,description) VALUES(?,?,?,?)`, [dimension.id, dimension.code, dimension.name, dimension.description]);
  add(`INSERT OR IGNORE INTO schools(id,name,city,country,ecological_region,latitude,longitude,data_status) VALUES('demo-s11','S11 \xD6rnek Orman Okulu','Ankara','T\xFCrkiye','\u0130\xE7 Anadolu',39.92,32.85,'DEMO')`);
  const accounts = [["demo-t11-1", "\xD6rnek \xD6\u011Fretmen 1", "teacher1@s11.demo.invalid", "TEACHER"], ["demo-t11-2", "\xD6rnek \xD6\u011Fretmen 2", "teacher2@s11.demo.invalid", "TEACHER"], ["demo-sa11", "\xD6rnek Okul Y\xF6neticisi", "schooladmin@s11.demo.invalid", "SCHOOL_ADMIN"]];
  for (const [id, name, email, role] of accounts) {
    add(`INSERT OR IGNORE INTO users(id,name,email,password_hash,role,school_id,data_status) VALUES(?,?,?,?,?,'demo-s11','DEMO')`, [id, name, email, hashPassword(demoPassword), role]);
    if (role === "TEACHER") add(`INSERT OR IGNORE INTO teachers(id,user_id,branch,role,data_status) VALUES(?,?,?,'Teacher','DEMO')`, [`demo-prof-${id}`, id, "Fen Bilimleri"]);
  }
  const teacherIds = ["demo-t11-1", "demo-t11-2"];
  for (let g = 0; g < 3; g++) {
    const gid = `demo-g11-${g + 1}`;
    add(`INSERT OR IGNORE INTO project_groups(id,school_id,teacher_id,name,grade_level,data_status) VALUES(?,'demo-s11',?,?,?,'DEMO')`, [gid, `demo-prof-${teacherIds[g % 2]}`, groups[g], g === 2 ? "7-8" : "5-6"]);
    for (let i = 0; i < 4; i++) {
      const sid = `demo-st11-${g + 1}-${i + 1}`;
      const uid = `demo-user11-${g + 1}-${i + 1}`;
      const code = `P-11${String(g * 4 + i + 1).padStart(3, "0")}`;
      const grade = g === 2 ? "7-8" : "5-6";
      add(`INSERT OR IGNORE INTO users(id,name,email,password_hash,role,school_id,grade_level,data_status) VALUES(?,?,?,?,'STUDENT','demo-s11',?,'DEMO')`, [uid, names[i], `student-${code.toLowerCase()}@s11.demo.invalid`, hashPassword(demoPassword), grade]);
      add(`INSERT OR IGNORE INTO students(id,user_id,group_id,display_name,grade_level,demo_flag,data_status) VALUES(?,?,?,?,?,1,'DEMO')`, [sid, uid, gid, code, grade]);
      add(`INSERT OR IGNORE INTO student_participant_map(student_id,participant_code) VALUES(?,?)`, [sid, code]);
    }
  }
  for (let i = 0; i < activities.length; i++) {
    const [code, name, description, core] = activities[i];
    const id = `demo-act11-${i + 1}`;
    add(`INSERT OR IGNORE INTO activities(id,code,core_id,name,description,objective,level,duration_minutes,location,initial_curiosity,safety_notes,nature_ethics,backpack_items,day_number,data_status) VALUES(?,?,?,?,?,?,?,45,'Okul bah\xE7esi','Neyi merak ediyoruz?','\xD6\u011Fretmen g\xF6zetimi','Canl\u0131lara zarar vermeden g\xF6zlemle','["defter","cetvel"]',?,'DEMO')`, [id, code, core, name, description, "\xD6rnek \xF6l\xE7\xFCm ve g\xF6zlem yapma", "5-6", i % 5 + 1]);
    add(`INSERT OR IGNORE INTO activity_steps(id,activity_id,step_order,title,description,cycle_stage) VALUES(?,?,1,'G\xF6zlemle','\xD6rnek kay\u0131t olu\u015Ftur','KESFET')`, [`demo-step11-${i + 1}`, id]);
  }
  const start = /* @__PURE__ */ new Date("2027-04-26T09:00:00.000Z");
  for (let day = 0; day < 5; day++) {
    const from = new Date(start.getTime() + day * 864e5).toISOString();
    const to = new Date(start.getTime() + day * 864e5 + 36e5).toISOString();
    add(`INSERT OR IGNORE INTO activity_plans(id,activity_id,school_id,group_id,teacher_user_id,participant_group,starts_at,ends_at,status,data_status) VALUES(?,?, 'demo-s11',?,?,?, ?,?,'PLANLANDI','DEMO')`, [`demo-plan11-${day + 1}`, `demo-act11-${day + 1}`, "demo-g11-1", `demo-t11-${day % 2 + 1}`, groups[0], from, to]);
  }
  for (let i = 0; i < 12; i++) {
    const student = `demo-st11-${Math.floor(i / 4) + 1}-${i % 4 + 1}`, act = `demo-act11-${i % 6 + 1}`, core = activities[i % 6][3], obs = `demo-obs11-${i + 1}`;
    if (i < 8) add(`INSERT OR IGNORE INTO questions(id,student_id,activity_id,core_id,question_text,day_number,data_status) VALUES(?,?,?,?,?,?, 'DEMO')`, [`demo-q11-${i + 1}`, student, act, core, `\xD6rnek ara\u015Ft\u0131rma sorusu ${i + 1}: G\xF6zlenen ko\u015Ful sonucu etkiler mi?`, i % 5 + 1]);
    add(`INSERT OR IGNORE INTO observations(id,student_id,activity_id,core_id,observation_text,latitude,longitude,data_status) VALUES(?,?,?,?,?,39.92,32.85,'DEMO')`, [obs, student, act, core, `SENTET\u0130K \xD6RNEK: g\xF6zlem kayd\u0131 ${i + 1}`]);
    if (i < 10) add(`INSERT OR IGNORE INTO measurements(id,observation_id,variable_name,value,unit,method,data_status) VALUES(?,?,?, ?,?,'\xD6rnek y\xF6ntem','DEMO')`, [`demo-meas11-${i + 1}`, obs, i % 2 ? "Toprak nemi" : "G\xF6vde \xE7evresi", i % 2 ? 34 + i : 50 + i, i % 2 ? "%" : "cm"]);
    if (i < 8) {
      add(`INSERT OR IGNORE INTO reflections(id,student_id,activity_id,learned,uncertain,new_question,data_status) VALUES(?,?,?,?,?,?, 'DEMO')`, [`demo-ref11-${i + 1}`, student, act, "\xD6rnek g\xF6zlemden \xE7\u0131kar\u0131m yapt\u0131m.", "\xD6l\xE7\xFCm tekrar\u0131 gerekli.", "Bu de\u011Fi\u015Fken g\xFCn i\xE7inde nas\u0131l de\u011Fi\u015Fir?"]);
      add(`INSERT OR IGNORE INTO instructor_observations(id,student_id,teacher_id,activity_id,day_number,participation_score,observation_notes,pedagogical_flags,data_status) VALUES(?,?,?,?,?,3,'Sentetik \xF6rnek geri bildirim','[]','DEMO')`, [`demo-iobs11-${i + 1}`, student, teacherIds[i % 2], act, i % 5 + 1]);
      add(`INSERT OR IGNORE INTO rubric_scores(id,student_id,activity_id,dimension_id,score,teacher_id,feedback,data_status) VALUES(?,?,?,?,3,?,'Sentetik \xF6rnek de\u011Ferlendirme','DEMO')`, [`demo-rub11-${i + 1}`, student, act, "dim-1", teacherIds[i % 2]]);
    }
  }
  for (let i = 0; i < 5; i++) add(`INSERT OR IGNORE INTO map_points(id,school_id,activity_id,core_id,title,layer_type,latitude,longitude,details,data_status) VALUES(?,'demo-s11',?,?,'SENTET\u0130K \xD6RNEK NOKTA','TREE',?,?,?,'DEMO')`, [`demo-map11-${i + 1}`, `demo-act11-${i + 1}`, activities[i][3], 39.92 + i * 1e-3, 32.85 + i * 1e-3, JSON.stringify({ synthetic: true, label: "Yakla\u015F\u0131k \xF6rnek koordinat" })]);
  await db.batch(sqls, "write");
  const adminAfter = await db.execute(`SELECT id FROM users WHERE role='ADMIN' LIMIT 1`);
  if ((adminAfter.rows[0]?.id || null) !== adminBefore) throw new Error("ADMIN hesab\u0131 b\xFCt\xFCnl\xFC\u011F\xFC de\u011Fi\u015Fti.");
  return { insertStatements: sqls.length, adminUnchanged: true };
}

// server-routes/admin/demo-seed.ts
async function handler12(req, res) {
  const user = await getManagementUser(req);
  if (!user) return res.status(401).json({ error: "Oturum gerekli." });
  if (user.role !== "ADMIN") return res.status(403).json({ error: "Yaln\u0131zca ADMIN." });
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const result = await seedDemoData();
    await writeAudit(user.id, "demo_data", null, "SEED_DEMO", result);
    return res.status(200).json(result);
  } catch (e) {
    console.error("[DEMO_SEED_DB] Demo seed failed", { code: e?.code, message: e?.message });
    const message = String(e?.message || "");
    if (/no such table|no such column/i.test(message)) return res.status(503).json({ error: "DEMO seed i\xE7in gereken migration eksik. \xD6nce 001\u2013005 migration\u2019lar\u0131n\u0131 demo-preview DB \xFCzerinde uygulay\u0131n." });
    return res.status(400).json({ error: message || "DEMO seed ba\u015Far\u0131s\u0131z." });
  }
}

// server-routes/admin/export-data.ts
import { randomBytes as randomBytes3 } from "crypto";

// src/services/exportService.ts
function anonymizeSchools(schools) {
  const map = {};
  schools.forEach((sch, index) => {
    map[sch.id] = `S${String(index + 1).padStart(2, "0")}`;
  });
  return map;
}
function generateRecordsCSV(records) {
  const headers = [
    "participant_code",
    "school_code",
    "core_code",
    "day_number",
    "variable_name",
    "value",
    "unit",
    "method",
    "behavioral_frequency",
    "rubric_dim_inq_score",
    "question_text",
    "data_status",
    "analysis_eligible",
    "ai_scaffolding_status",
    "reflection_learned",
    "reflection_uncertain",
    "reflection_new_question",
    "instructor_participation_score",
    "instructor_observation_notes",
    "instructor_pedagogical_flags"
  ];
  const rows = records.map((r) => [
    r.participant_code,
    r.school_code,
    r.core_code,
    r.day_number,
    r.variable_name,
    r.value,
    r.unit,
    r.method,
    r.behavioral_frequency,
    r.rubric_dim_inq_score !== void 0 ? r.rubric_dim_inq_score : "",
    r.question_text || "",
    r.data_status,
    r.analysis_eligible ? "true" : "false",
    r.ai_scaffolding_status,
    r.reflection_learned || "",
    r.reflection_uncertain || "",
    r.reflection_new_question || "",
    r.instructor_participation_score !== void 0 ? r.instructor_participation_score : "",
    r.instructor_observation_notes || "",
    r.instructor_pedagogical_flags || ""
  ]);
  return [headers.join(","), ...rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))].join("\n");
}
function sanitizeFreeText(text) {
  if (!text) return "";
  const str = String(text);
  let sanitized = str.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[MASKED_EMAIL]");
  sanitized = sanitized.replace(/(\+?90|0)?\s*\(?([0-9]{3})\)?\s*([0-9]{3})\s*([0-9]{2})\s*([0-9]{2})/g, "[MASKED_PHONE]");
  return sanitized;
}

// server-routes/admin/export-data.ts
var sources = {
  questions: `SELECT pm.participant_code,pg.school_id,c.code AS core_code,a.code AS activity_code,q.day_number,q.question_text,q.status,q.teacher_score,q.data_status FROM questions q JOIN students st ON st.id=q.student_id JOIN project_groups pg ON pg.id=st.group_id LEFT JOIN student_participant_map pm ON pm.student_id=st.id LEFT JOIN cores c ON c.id=q.core_id LEFT JOIN activities a ON a.id=q.activity_id WHERE q.data_status='REAL'`,
  observations: `SELECT pm.participant_code,pg.school_id,c.code AS core_code,a.code AS activity_code,o.observation_text,o.observed_at,o.data_status FROM observations o JOIN students st ON st.id=o.student_id JOIN project_groups pg ON pg.id=st.group_id LEFT JOIN student_participant_map pm ON pm.student_id=st.id LEFT JOIN cores c ON c.id=o.core_id LEFT JOIN activities a ON a.id=o.activity_id WHERE o.data_status='REAL'`,
  measurements: `SELECT pm.participant_code,pg.school_id,c.code AS core_code,a.code AS activity_code,m.variable_name,m.value,m.unit,m.method,m.measured_at,m.data_status FROM measurements m JOIN observations o ON o.id=m.observation_id JOIN students st ON st.id=o.student_id JOIN project_groups pg ON pg.id=st.group_id LEFT JOIN student_participant_map pm ON pm.student_id=st.id LEFT JOIN cores c ON c.id=o.core_id LEFT JOIN activities a ON a.id=o.activity_id WHERE m.data_status='REAL'`,
  reflections: `SELECT pm.participant_code,pg.school_id,a.code AS activity_code,r.learned,r.uncertain,r.new_question,r.created_at,r.data_status FROM reflections r JOIN students st ON st.id=r.student_id JOIN project_groups pg ON pg.id=st.group_id LEFT JOIN student_participant_map pm ON pm.student_id=st.id LEFT JOIN activities a ON a.id=r.activity_id WHERE r.data_status='REAL'`,
  instructor_observations: `SELECT pm.participant_code,pg.school_id,a.code AS activity_code,io.day_number,io.participation_score,io.observation_notes,io.pedagogical_flags,io.data_status FROM instructor_observations io JOIN students st ON st.id=io.student_id JOIN project_groups pg ON pg.id=st.group_id LEFT JOIN student_participant_map pm ON pm.student_id=st.id LEFT JOIN activities a ON a.id=io.activity_id WHERE io.data_status='REAL'`,
  rubrics: `SELECT pm.participant_code,pg.school_id,a.code AS activity_code,d.code AS dimension_code,r.score,r.feedback,r.created_at,r.data_status FROM rubric_scores r JOIN students st ON st.id=r.student_id JOIN project_groups pg ON pg.id=st.group_id LEFT JOIN student_participant_map pm ON pm.student_id=st.id LEFT JOIN activities a ON a.id=r.activity_id LEFT JOIN learning_dimensions d ON d.id=r.dimension_id WHERE r.data_status='REAL'`,
  activity_plans: `SELECT p.school_id,a.code AS activity_code,p.starts_at,p.ends_at,p.status,p.participant_group,p.completion_notes,p.data_status FROM activity_plans p JOIN activities a ON a.id=p.activity_id WHERE p.data_status='REAL'`,
  map_points: `SELECT mp.school_id,c.code AS core_code,mp.layer_type,mp.data_status FROM map_points mp LEFT JOIN cores c ON c.id=mp.core_id WHERE mp.data_status='REAL'`
};
function csvCell(value) {
  let v = value == null ? "" : String(value);
  if (/^[\s]*[=+@\-\t\r]/.test(v)) v = "'" + v;
  return `"${v.replace(/"/g, '""')}"`;
}
async function handler13(req, res) {
  const user = await getManagementUser(req);
  if (!user) return res.status(401).json({ error: "Oturum gerekli." });
  if (user.role !== "ADMIN") return res.status(403).json({ error: "D\u0131\u015Fa aktarma yaln\u0131zca ADMIN yetkisindedir." });
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  try {
    const dataset = String(req.query?.dataset || "");
    const format = String(req.query?.format || "json");
    if (!sources[dataset]) return res.status(400).json({ error: "Ge\xE7ersiz veri seti." });
    if (!["json", "csv", "excel"].includes(format)) return res.status(400).json({ error: "Format json, csv veya excel olmal\u0131d\u0131r." });
    const rows = (await db.execute(sources[dataset])).rows;
    const schools = (await db.execute(`SELECT id FROM schools ORDER BY id`)).rows;
    const schoolMap = new Map(schools.map((s, i) => [String(s.id), `S${String(i + 1).padStart(2, "0")}`]));
    for (const row of rows) {
      const schoolId = row.school_id;
      delete row.school_id;
      if (schoolId) row.school_code = schoolMap.get(String(schoolId)) || "S00";
      if (row.participant_code == null) {
        delete row.participant_code;
      }
    }
    const sourceQuery = sources[dataset];
    if (sourceQuery.includes("participant_code")) {
      const studentIds = (await db.execute({ sql: `SELECT DISTINCT st.id FROM students st JOIN project_groups pg ON pg.id=st.group_id WHERE st.data_status='REAL'` })).rows;
      for (const item of studentIds) {
        const studentId = String(item.id);
        const found = await db.execute({ sql: `SELECT participant_code FROM student_participant_map WHERE student_id=?`, args: [studentId] });
        if (!found.rows.length) await db.execute({ sql: `INSERT OR IGNORE INTO student_participant_map(student_id,participant_code) VALUES(?,?)`, args: [studentId, `P-${randomBytes3(4).toString("hex").slice(0, 5).toUpperCase()}`] });
      }
      const refreshed = (await db.execute(sources[dataset])).rows;
      rows.splice(0, rows.length, ...refreshed.map((row) => {
        const schoolId = row.school_id;
        delete row.school_id;
        if (schoolId) row.school_code = schoolMap.get(String(schoolId)) || "S00";
        return row;
      }));
    }
    for (const row of rows) for (const [key, value] of Object.entries(row)) if (typeof value === "string" && /(text|notes|learned|uncertain|question|details|feedback|flags|group)/i.test(key)) row[key] = sanitizeFreeText(value);
    if (format === "json") return res.status(200).json({ dataset, recordCount: rows.length, dataStatus: "REAL", records: rows });
    const columns = Array.from(new Set(rows.flatMap((row) => Object.keys(row))));
    const csv = [columns.map(csvCell).join(","), ...rows.map((row) => columns.map((column) => csvCell(row[column])).join(","))].join("\r\n");
    return res.status(200).json({ dataset, recordCount: rows.length, format, content: format === "excel" ? `\uFEFF${csv}` : csv });
  } catch {
    return res.status(500).json({ error: "Anonim d\u0131\u015Fa aktarma ba\u015Far\u0131s\u0131z oldu." });
  }
}

// server-routes/admin/export.ts
var eligibleRealStudents = `
  SELECT st.id
  FROM students st
  JOIN project_groups pg ON pg.id = st.group_id
  JOIN schools s ON s.id = pg.school_id
  WHERE st.data_status = 'REAL'
    AND pg.data_status = 'REAL'
    AND s.data_status = 'REAL'
`;
function escapeCsvFormulaValues(record) {
  const safeRecord = { ...record };
  for (const [key, value] of Object.entries(safeRecord)) {
    const firstCharacterCode = typeof value === "string" ? value.charCodeAt(0) : -1;
    const startsWithControl = firstCharacterCode >= 0 && (firstCharacterCode <= 31 || firstCharacterCode === 127);
    if (typeof value === "string" && (startsWithControl || /^\s*[=+\-@]/.test(value))) {
      safeRecord[key] = `'${value}`;
    }
  }
  return safeRecord;
}
async function getPersistentParticipantCodeDB(dbClient, studentId) {
  const res = await dbClient.execute({
    sql: `SELECT participant_code FROM student_participant_map WHERE student_id = ?`,
    args: [studentId]
  });
  if (res.rows.length > 0) {
    return res.rows[0].participant_code;
  }
  const newCode = `P-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
  try {
    await dbClient.execute({
      sql: `INSERT OR IGNORE INTO student_participant_map (student_id, participant_code) VALUES (?, ?)`,
      args: [studentId, newCode]
    });
    const verify = await dbClient.execute({
      sql: `SELECT participant_code FROM student_participant_map WHERE student_id = ?`,
      args: [studentId]
    });
    return verify.rows[0].participant_code;
  } catch {
    return `P-${Math.abs(studentId.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0)).toString(36).substring(0, 5).toUpperCase()}`;
  }
}
async function handler14(req, res) {
  const user = await getAuthUser(req);
  if (!user) {
    return sendError(res, 401, "Unauthorized: Valid session required for data export");
  }
  if (user.role !== "ADMIN") {
    return sendError(res, 403, "Forbidden: Admin access required for data export");
  }
  if (req.method !== "GET") {
    return sendError(res, 405, "Method not allowed");
  }
  try {
    const [qRes, obsRes, measRes, refRes, ioRes, rubRes, mpRes, schRes, stuRes, grpRes] = await Promise.all([
      db.execute({ sql: `SELECT q.* FROM questions q WHERE q.data_status = 'REAL' AND q.student_id IN (${eligibleRealStudents})` }),
      db.execute({ sql: `SELECT o.* FROM observations o WHERE o.data_status = 'REAL' AND o.student_id IN (${eligibleRealStudents})` }),
      db.execute({ sql: `SELECT m.* FROM measurements m JOIN observations o ON o.id = m.observation_id WHERE m.data_status = 'REAL' AND o.data_status = 'REAL' AND o.student_id IN (${eligibleRealStudents})` }),
      db.execute({ sql: `SELECT r.* FROM reflections r WHERE r.data_status = 'REAL' AND r.student_id IN (${eligibleRealStudents})` }),
      db.execute({ sql: `SELECT io.* FROM instructor_observations io WHERE io.data_status = 'REAL' AND io.student_id IN (${eligibleRealStudents})` }),
      db.execute({ sql: `SELECT r.* FROM rubric_scores r WHERE r.data_status = 'REAL' AND r.student_id IN (${eligibleRealStudents})` }),
      db.execute("SELECT mp.* FROM map_points mp WHERE mp.data_status = 'REAL' AND mp.school_id IN (SELECT id FROM schools WHERE data_status = 'REAL')"),
      db.execute("SELECT * FROM schools WHERE data_status = 'REAL'"),
      db.execute({ sql: `SELECT st.* FROM students st WHERE st.id IN (${eligibleRealStudents})` }),
      db.execute("SELECT pg.* FROM project_groups pg JOIN schools s ON s.id = pg.school_id WHERE pg.data_status = 'REAL' AND s.data_status = 'REAL'")
    ]);
    const questions = qRes.rows;
    const observations = obsRes.rows;
    const measurements = measRes.rows;
    const reflections = refRes.rows;
    const instructorObservations = ioRes.rows;
    const rubricScores = rubRes.rows;
    const schools = schRes.rows;
    const students = stuRes.rows;
    const groups2 = grpRes.rows;
    const studentSchoolMap = {};
    const groupSchoolMap = {};
    groups2.forEach((g) => {
      if (g.id && g.school_id) groupSchoolMap[g.id] = g.school_id;
    });
    students.forEach((s) => {
      if (s.id && s.group_id && groupSchoolMap[s.group_id]) {
        studentSchoolMap[s.id] = groupSchoolMap[s.group_id];
      }
    });
    const studentIds = Array.from(/* @__PURE__ */ new Set([
      ...questions.map((q) => q.student_id),
      ...observations.map((o) => o.student_id),
      ...reflections.map((r) => r.student_id),
      ...instructorObservations.map((io) => io.student_id)
    ]));
    const participantMap = {};
    for (const id of studentIds) {
      if (id) {
        participantMap[id] = await getPersistentParticipantCodeDB(db, id);
      }
    }
    const schoolMap = anonymizeSchools(schools);
    const records = [];
    questions.forEach((q) => {
      const pCode = participantMap[q.student_id] || "P-ANON";
      const recordSchoolId = studentSchoolMap[q.student_id] || q.school_id;
      const sCode = recordSchoolId ? schoolMap[recordSchoolId] || "S-UNKNOWN" : "S-UNKNOWN";
      const relatedObs = observations.filter((o) => o.student_id === q.student_id);
      const relatedObsIds = new Set(relatedObs.map((o) => o.id));
      const relatedMeas = measurements.filter((m) => relatedObsIds.has(m.observation_id));
      const relatedRubric = rubricScores.find((r) => r.student_id === q.student_id && r.dimension_id === "dim-2");
      const matchRef = reflections.find((r) => r.student_id === q.student_id);
      const matchIO = instructorObservations.find((io) => io.student_id === q.student_id && io.day_number === q.day_number);
      const isReal = q.data_status === "REAL";
      const sanitizedQText = sanitizeFreeText(q.question_text);
      const sanitizedRefLearned = sanitizeFreeText(matchRef?.learned);
      const sanitizedRefUncertain = sanitizeFreeText(matchRef?.uncertain);
      const sanitizedRefNewQ = sanitizeFreeText(matchRef?.new_question);
      const sanitizedIONotes = sanitizeFreeText(matchIO?.observation_notes);
      if (relatedMeas.length > 0) {
        relatedMeas.forEach((m) => {
          records.push({
            participant_code: pCode,
            school_code: sCode,
            core_code: q.core_id,
            day_number: q.day_number,
            variable_name: m.variable_name,
            value: m.value,
            unit: m.unit,
            method: m.method,
            behavioral_frequency: relatedMeas.length,
            rubric_dim_inq_score: relatedRubric ? relatedRubric.score : void 0,
            question_text: sanitizedQText,
            data_status: m.data_status,
            analysis_eligible: m.data_status === "REAL",
            ai_scaffolding_status: "not_recorded",
            reflection_learned: sanitizedRefLearned,
            reflection_uncertain: sanitizedRefUncertain,
            reflection_new_question: sanitizedRefNewQ,
            instructor_participation_score: matchIO ? matchIO.participation_score : void 0,
            instructor_observation_notes: sanitizedIONotes,
            instructor_pedagogical_flags: matchIO?.pedagogical_flags
          });
        });
      } else {
        records.push({
          participant_code: pCode,
          school_code: sCode,
          core_code: q.core_id,
          day_number: q.day_number,
          variable_name: "Ara\u015Ft\u0131rma Sorusu Kayd\u0131",
          value: 1,
          unit: "adet",
          method: "Soru T\xFCretme",
          behavioral_frequency: 1,
          rubric_dim_inq_score: relatedRubric ? relatedRubric.score : void 0,
          question_text: sanitizedQText,
          data_status: q.data_status,
          analysis_eligible: isReal,
          ai_scaffolding_status: "not_recorded",
          reflection_learned: sanitizedRefLearned,
          reflection_uncertain: sanitizedRefUncertain,
          reflection_new_question: sanitizedRefNewQ,
          instructor_participation_score: matchIO ? matchIO.participation_score : void 0,
          instructor_observation_notes: sanitizedIONotes,
          instructor_pedagogical_flags: matchIO?.pedagogical_flags
        });
      }
    });
    const csvContent = generateRecordsCSV(records.map(escapeCsvFormulaValues));
    const stats = {
      total_records: records.length,
      questions_count: questions.length,
      observations_count: observations.length,
      measurements_count: measurements.length,
      reflections_count: reflections.length,
      instructor_observations_count: instructorObservations.length,
      rubric_scores_count: rubricScores.length,
      map_points_count: mpRes.rows.length,
      by_day: {
        day_1: records.filter((r) => r.day_number === 1).length,
        day_2: records.filter((r) => r.day_number === 2).length,
        day_3: records.filter((r) => r.day_number === 3).length,
        day_4: records.filter((r) => r.day_number === 4).length,
        day_5: records.filter((r) => r.day_number === 5).length
      }
    };
    return sendJson(res, 200, {
      success: true,
      stats,
      csv: csvContent
    });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
}

// server-routes/admin/groups.ts
import { randomUUID as randomUUID5 } from "crypto";
async function handler15(req, res) {
  const actor = await getManagementUser(req);
  if (!actor) return res.status(401).json({ error: "Oturum gerekli." });
  if (!["ADMIN", "SCHOOL_ADMIN"].includes(actor.role)) return res.status(403).json({ error: "Grup y\xF6netimi yetkiniz yok." });
  try {
    if (req.method === "GET") {
      if (actor.role === "SCHOOL_ADMIN" && !actor.school_id) return res.status(403).json({ error: "Okul kapsam\u0131 tan\u0131ml\u0131 de\u011Fil." });
      const school = actor.role === "SCHOOL_ADMIN" ? actor.school_id : req.query?.schoolId;
      const gv = await demoVisibilityClause("g");
      const sv = await demoVisibilityClause("st");
      const clauses = [gv, await demoVisibilityClause("s"), `(u.id IS NULL OR ${await demoVisibilityClause("u")})`];
      const args = [];
      if (school) {
        clauses.push("g.school_id=?");
        args.push(school);
      }
      const result = await db.execute({ sql: `SELECT g.id,g.school_id,g.teacher_id,g.name,g.grade_level,g.data_status,t.user_id AS teacher_user_id,u.name AS teacher_name,s.name AS school_name,(SELECT COUNT(*) FROM students st WHERE st.group_id=g.id AND ${sv}) AS student_count FROM project_groups g JOIN schools s ON s.id=g.school_id LEFT JOIN teachers t ON t.id=g.teacher_id LEFT JOIN users u ON u.id=t.user_id WHERE ${clauses.join(" AND ")} ORDER BY s.name,g.name`, args });
      return res.status(200).json({ groups: result.rows });
    }
    if (req.method === "POST") {
      const b = req.body || {};
      if (!b.name?.trim() || !b.schoolId || !["5-6", "7-8"].includes(b.gradeLevel)) return res.status(400).json({ error: "Grup ad\u0131, okul ve s\u0131n\u0131f d\xFCzeyi zorunludur." });
      if (actor.role === "SCHOOL_ADMIN" && b.schoolId !== actor.school_id) return res.status(403).json({ error: "Ba\u015Fka okulda grup olu\u015Fturulamaz." });
      const activeSchool = await db.execute({ sql: `SELECT is_active FROM schools WHERE id=?`, args: [b.schoolId] });
      if (!activeSchool.rows[0] || Number(activeSchool.rows[0].is_active) !== 1) return res.status(400).json({ error: "Aktif okul se\xE7ilmelidir." });
      const id = randomUUID5();
      await db.execute({ sql: `INSERT INTO project_groups(id,school_id,teacher_id,name,grade_level,data_status) VALUES(?,?,NULL,?,?,?)`, args: [id, b.schoolId, b.name.trim(), b.gradeLevel, b.dataStatus || "DEMO"] });
      await writeAudit(actor.id, "group", id, "created", { school_id: b.schoolId });
      return res.status(201).json({ id });
    }
    if (req.method === "PUT") {
      const b = req.body || {};
      if (!b.id) return res.status(400).json({ error: "Grup ID zorunludur." });
      const row = await db.execute({ sql: `SELECT school_id FROM project_groups WHERE id=?`, args: [b.id] });
      if (!row.rows[0]) return res.status(404).json({ error: "Grup bulunamad\u0131." });
      if (actor.role === "SCHOOL_ADMIN" && row.rows[0].school_id !== actor.school_id) return res.status(403).json({ error: "Ba\u015Fka okul grubu de\u011Fi\u015Ftirilemez." });
      if (b.teacherUserId !== void 0) {
        let teacherId = null;
        if (b.teacherUserId) {
          const t = await db.execute({ sql: `SELECT t.id FROM teachers t JOIN users u ON u.id=t.user_id WHERE t.user_id=? AND u.school_id=? AND u.role='TEACHER' AND u.is_active=1`, args: [b.teacherUserId, row.rows[0].school_id] });
          if (!t.rows[0]) return res.status(400).json({ error: "\xD6\u011Fretmen ayn\u0131 okulda aktif olmal\u0131d\u0131r." });
          teacherId = t.rows[0].id;
        }
        await db.execute({ sql: `UPDATE project_groups SET teacher_id=? WHERE id=?`, args: [teacherId, b.id] });
      }
      if (b.name || b.gradeLevel) await db.execute({ sql: `UPDATE project_groups SET name=COALESCE(?,name),grade_level=COALESCE(?,grade_level) WHERE id=?`, args: [b.name?.trim() || null, b.gradeLevel || null, b.id] });
      await writeAudit(actor.id, "group", b.id, "updated");
      return res.status(200).json({ success: true });
    }
    return res.status(405).json({ error: "Method not allowed" });
  } catch {
    return res.status(500).json({ error: "Grup i\u015Flemi tamamlanamad\u0131." });
  }
}

// server-routes/admin/schools.ts
import { randomUUID as randomUUID6 } from "crypto";
async function handler16(req, res) {
  const actor = await getManagementUser(req);
  if (!actor) return res.status(401).json({ error: "Oturum gerekli." });
  if (!["ADMIN", "SCHOOL_ADMIN"].includes(actor.role)) return res.status(403).json({ error: "Okul y\xF6netimi yetkiniz yok." });
  try {
    if (req.method === "GET") {
      if (actor.role === "SCHOOL_ADMIN" && !actor.school_id) return res.status(403).json({ error: "Okul kapsam\u0131 tan\u0131ml\u0131 de\u011Fil." });
      const id = req.query?.id;
      const where = actor.role === "SCHOOL_ADMIN" ? actor.school_id : id;
      const schoolVisible = await demoVisibilityClause("s");
      const groupVisible = await demoVisibilityClause("g");
      const userVisible = await demoVisibilityClause("u");
      const planVisible = await demoVisibilityClause("p");
      const result = await db.execute({
        sql: `SELECT s.*, (SELECT COUNT(*) FROM users u WHERE u.school_id=s.id AND u.role='TEACHER' AND u.is_active=1 AND ${userVisible}) AS teacher_count, (SELECT COUNT(*) FROM project_groups g WHERE g.school_id=s.id AND ${groupVisible}) AS group_count, (SELECT COUNT(*) FROM students st JOIN project_groups g ON st.group_id=g.id WHERE g.school_id=s.id AND ${groupVisible} AND ${await demoVisibilityClause("st")}) AS student_count, (SELECT COUNT(*) FROM activity_plans p WHERE p.school_id=s.id AND ${planVisible}) AS plan_count FROM schools s WHERE ${schoolVisible}${where ? " AND s.id=?" : ""} ORDER BY s.name`,
        args: where ? [where] : []
      });
      if (id && !result.rows.length) return res.status(404).json({ error: "Okul bulunamad\u0131." });
      if (id) {
        const schoolId = String(result.rows[0].id);
        const [groups2, teachers, plans] = await Promise.all([
          db.execute({ sql: `SELECT id,name,grade_level,data_status FROM project_groups WHERE school_id=? AND ${groupVisible} ORDER BY name`, args: [schoolId] }),
          db.execute({ sql: `SELECT id,name,email,is_active FROM users WHERE school_id=? AND role='TEACHER' AND ${userVisible} ORDER BY name`, args: [schoolId] }),
          db.execute({ sql: `SELECT p.id,p.starts_at,p.ends_at,p.status,a.name AS activity_name,u.name AS teacher_name FROM activity_plans p JOIN activities a ON a.id=p.activity_id JOIN users u ON u.id=p.teacher_user_id WHERE p.school_id=? AND ${planVisible} ORDER BY p.starts_at DESC LIMIT 100`, args: [schoolId] })
        ]);
        return res.status(200).json({ school: result.rows[0], groups: groups2.rows, teachers: teachers.rows, plans: plans.rows });
      }
      return res.status(200).json({ schools: result.rows });
    }
    if (req.method === "POST") {
      if (actor.role !== "ADMIN") return res.status(403).json({ error: "Yaln\u0131zca ADMIN okul olu\u015Fturabilir." });
      const { name, city, country = "T\xFCrkiye", ecologicalRegion, latitude, longitude, dataStatus = "DEMO" } = req.body || {};
      const lat = Number(latitude), lon = Number(longitude);
      if (!name?.trim() || !city?.trim() || !ecologicalRegion?.trim() || !Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) return res.status(400).json({ error: "Okul ad\u0131, il, ekolojik b\xF6lge ve ge\xE7erli koordinatlar zorunludur." });
      if (!["REAL", "DEMO", "SYNTHETIC", "TEST"].includes(dataStatus)) return res.status(400).json({ error: "Ge\xE7ersiz veri stat\xFCs\xFC." });
      const id = randomUUID6();
      await db.execute({ sql: `INSERT INTO schools(id,name,city,country,ecological_region,latitude,longitude,data_status,is_active) VALUES(?,?,?,?,?,?,?,?,1)`, args: [id, name.trim(), city.trim(), country, ecologicalRegion.trim(), lat, lon, dataStatus] });
      await writeAudit(actor.id, "school", id, "created", { data_status: dataStatus });
      return res.status(201).json({ id });
    }
    if (req.method === "PUT" || req.method === "PATCH") {
      const { id, name, city, country, ecologicalRegion, latitude, longitude, isActive } = req.body || {};
      if (!id) return res.status(400).json({ error: "Okul ID zorunludur." });
      if (!canManageSchool(actor, id)) return res.status(403).json({ error: "Ba\u015Fka okul y\xF6netilemez." });
      if (actor.role === "SCHOOL_ADMIN" && isActive !== void 0) return res.status(403).json({ error: "Okul y\xF6neticisi okul durumunu de\u011Fi\u015Ftiremez." });
      const lat = latitude === void 0 ? null : Number(latitude), lon = longitude === void 0 ? null : Number(longitude);
      if (latitude !== void 0 && (!Number.isFinite(lat) || lat < -90 || lat > 90)) return res.status(400).json({ error: "Enlem ge\xE7ersiz." });
      if (longitude !== void 0 && (!Number.isFinite(lon) || lon < -180 || lon > 180)) return res.status(400).json({ error: "Boylam ge\xE7ersiz." });
      const result = await db.execute({ sql: `UPDATE schools SET name=COALESCE(?,name),city=COALESCE(?,city),country=COALESCE(?,country),ecological_region=COALESCE(?,ecological_region),latitude=COALESCE(?,latitude),longitude=COALESCE(?,longitude),is_active=COALESCE(?,is_active),updated_at=CURRENT_TIMESTAMP WHERE id=?`, args: [name?.trim() || null, city?.trim() || null, country || null, ecologicalRegion?.trim() || null, lat, lon, isActive === void 0 ? null : Number(Boolean(isActive)), id] });
      if (Number(result.rowsAffected) === 0) return res.status(404).json({ error: "Okul bulunamad\u0131." });
      await writeAudit(actor.id, "school", id, isActive === false ? "deactivated" : "updated");
      return res.status(200).json({ success: true });
    }
    return res.status(405).json({ error: "Method not allowed" });
  } catch (error) {
    return respondDatabaseError("ADMIN_SCHOOLS", error, res);
  }
}

// server-routes/admin/users.ts
import { randomBytes as randomBytes4, randomUUID as randomUUID7 } from "crypto";
var ROLES = ["ADMIN", "SCHOOL_ADMIN", "TEACHER", "STUDENT", "DEMO_VIEWER"];
async function handler17(req, res) {
  const actor = await getManagementUser(req);
  if (!actor) return res.status(401).json({ error: "Oturum gerekli." });
  if (!["ADMIN", "SCHOOL_ADMIN", "TEACHER"].includes(actor.role)) return res.status(403).json({ error: "Kullan\u0131c\u0131 y\xF6netimi yetkiniz yok." });
  try {
    if (req.method === "GET") {
      if (actor.role === "TEACHER") return res.status(403).json({ error: "\xD6\u011Fretmen kullan\u0131c\u0131 listesini y\xF6netemez." });
      const { q = "", role = "", schoolId = "", active = "", auditUserId = "" } = req.query || {};
      if (auditUserId) {
        if (actor.role !== "ADMIN") return res.status(403).json({ error: "\u0130\u015Flem ge\xE7mi\u015Fi yaln\u0131zca sistem y\xF6neticisine a\xE7\u0131kt\u0131r." });
        const logs = await db.execute({ sql: `SELECT a.id,a.actor_user_id,a.target_type,a.target_id,a.action,a.metadata_json,a.created_at, actor.name AS actor_name FROM audit_logs a LEFT JOIN users actor ON actor.id=a.actor_user_id WHERE a.target_type='user' AND a.target_id=? ORDER BY a.created_at DESC LIMIT 100`, args: [auditUserId] });
        return res.status(200).json({ audit: logs.rows });
      }
      const clauses = [];
      const args = [];
      clauses.push(await demoVisibilityClause("u"));
      clauses.push(`(s.id IS NULL OR ${await demoVisibilityClause("s")})`);
      if (actor.role === "SCHOOL_ADMIN") {
        if (!actor.school_id) return res.status(403).json({ error: "Okul kapsam\u0131 tan\u0131ml\u0131 de\u011Fil." });
        clauses.push("u.school_id = ? AND u.role = 'TEACHER'");
        args.push(actor.school_id);
      }
      if (q) {
        clauses.push("(LOWER(u.name) LIKE ? OR LOWER(u.email) LIKE ?)");
        args.push(`%${String(q).toLowerCase()}%`, `%${String(q).toLowerCase()}%`);
      }
      if (role && ROLES.includes(role)) {
        clauses.push("u.role = ?");
        args.push(role);
      }
      if (schoolId && actor.role === "ADMIN") {
        clauses.push("u.school_id = ?");
        args.push(schoolId);
      }
      if (active === "0" || active === "1") {
        clauses.push("u.is_active = ?");
        args.push(Number(active));
      }
      const result = await db.execute({ sql: `SELECT u.id,u.name,u.email,u.role,u.school_id,u.grade_level,u.data_status,u.is_active,u.created_at,s.name AS school_name,pm.participant_code FROM users u LEFT JOIN schools s ON s.id=u.school_id LEFT JOIN students st ON st.user_id=u.id LEFT JOIN student_participant_map pm ON pm.student_id=st.id ${clauses.length ? `WHERE ${clauses.join(" AND ")}` : ""} ORDER BY u.name LIMIT 500`, args });
      return res.status(200).json({ users: result.rows });
    }
    if (req.method === "POST") {
      const { name, email, role, schoolId, gradeLevel, groupId, dataStatus: requestedStatus = "DEMO" } = req.body || {};
      if (actor.role === "TEACHER" && (role !== "STUDENT" || !groupId || !await canTeacherAccessGroup(actor, groupId))) return res.status(403).json({ error: "\xD6\u011Fretmen yaln\u0131zca kendi grubuna \xF6\u011Frenci ekleyebilir." });
      const targetSchool = actor.role === "ADMIN" ? schoolId || null : actor.school_id;
      const dataStatus = actor.role === "ADMIN" ? requestedStatus : actor.data_status;
      if (!ROLES.includes(role) || role !== "STUDENT" && (!name?.trim() || !email?.trim())) return res.status(400).json({ error: "Ad, e-posta ve ge\xE7erli rol zorunludur. \xD6\u011Frenci hesab\u0131nda ki\u015Fisel ad ve e-posta al\u0131nmaz." });
      if (actor.role === "SCHOOL_ADMIN" && role !== "TEACHER") return res.status(403).json({ error: "Okul y\xF6neticisi yaln\u0131zca \xF6\u011Fretmen olu\u015Fturabilir." });
      if (role !== "ADMIN" && !targetSchool) return res.status(400).json({ error: "Okul se\xE7ilmelidir." });
      if (targetSchool) {
        const school = await db.execute({ sql: `SELECT is_active FROM schools WHERE id=?`, args: [targetSchool] });
        if (!school.rows[0] || Number(school.rows[0].is_active) !== 1) return res.status(400).json({ error: "Aktif okul se\xE7ilmelidir." });
      }
      if (!["REAL", "DEMO", "SYNTHETIC", "TEST"].includes(dataStatus)) return res.status(400).json({ error: "Ge\xE7ersiz veri stat\xFCs\xFC." });
      let participantCode = null;
      let participantGrade = gradeLevel || null;
      if (role === "STUDENT") {
        if (!groupId) return res.status(400).json({ error: "\xD6\u011Frenci hesab\u0131 i\xE7in proje grubu se\xE7ilmelidir." });
        const group = await db.execute({ sql: `SELECT id,school_id,grade_level FROM project_groups WHERE id=?`, args: [groupId] });
        if (!group.rows[0] || group.rows[0].school_id !== targetSchool) return res.status(400).json({ error: "Grup se\xE7ilen okula ait olmal\u0131d\u0131r." });
        participantGrade = group.rows[0].grade_level;
        for (let attempt = 0; attempt < 5 && !participantCode; attempt++) {
          const code = `P-${randomBytes4(4).toString("hex").slice(0, 5).toUpperCase()}`;
          const exists = await db.execute({ sql: `SELECT 1 FROM student_participant_map WHERE participant_code=?`, args: [code] });
          if (!exists.rows.length) participantCode = code;
        }
        if (!participantCode) return res.status(500).json({ error: "Kat\u0131l\u0131mc\u0131 kodu olu\u015Fturulamad\u0131." });
      }
      const targetName = role === "STUDENT" ? `Kat\u0131l\u0131mc\u0131 ${participantCode}` : name.trim();
      const targetEmail = role === "STUDENT" ? `${participantCode.toLowerCase()}@participant.invalid` : email.trim().toLowerCase();
      const id = randomUUID7();
      const password = temporaryPassword();
      await db.execute({ sql: `INSERT INTO users (id,name,email,password_hash,role,school_id,grade_level,data_status,is_active) VALUES (?,?,?,?,?,?,?,?,1)`, args: [id, targetName, targetEmail, hashPassword(password), role, targetSchool, participantGrade, dataStatus] });
      if (role === "TEACHER") await db.execute({ sql: `INSERT INTO teachers (id,user_id,branch,role,data_status) VALUES (?,?,?,'Teacher',?)`, args: [randomUUID7(), id, "Belirtilmedi", dataStatus] });
      if (role === "STUDENT") {
        const studentId = randomUUID7();
        await db.execute({ sql: `INSERT INTO students(id,user_id,group_id,display_name,grade_level,demo_flag,data_status) VALUES(?,?,?,?,?,0,?)`, args: [studentId, id, groupId, participantCode, participantGrade, dataStatus] });
        await db.execute({ sql: `INSERT INTO student_participant_map(student_id,participant_code) VALUES(?,?)`, args: [studentId, participantCode] });
      }
      await writeAudit(actor.id, "user", id, "created", { role, school_id: targetSchool });
      return res.status(201).json({ user: { id, name: targetName, email: targetEmail, role, school_id: targetSchool, participant_code: participantCode }, temporaryPassword: password, ...participantCode ? { participantCode } : {} });
    }
    if (req.method === "PUT" || req.method === "PATCH") {
      if (actor.role === "TEACHER") return res.status(403).json({ error: "\xD6\u011Fretmen y\xF6netim i\u015Flemi yapamaz." });
      const { id, action, name, email, role, schoolId, gradeLevel, isActive, groupId } = req.body || {};
      if (!id) return res.status(400).json({ error: "Kullan\u0131c\u0131 ID zorunludur." });
      const found = await db.execute({ sql: `SELECT id,role,school_id FROM users WHERE id=?`, args: [id] });
      const target = found.rows[0];
      if (!target) return res.status(404).json({ error: "Kullan\u0131c\u0131 bulunamad\u0131." });
      if (target.role === "ADMIN" && id !== actor.id) return res.status(403).json({ error: "Ba\u015Fka bir ADMIN hesab\u0131 bu ekrandan de\u011Fi\u015Ftirilemez." });
      if (target.role === "ADMIN") return res.status(403).json({ error: "Mevcut ADMIN hesab\u0131 bu aray\xFCzden de\u011Fi\u015Ftirilemez." });
      if (!canManageSchool(actor, target.school_id)) return res.status(403).json({ error: "Ba\u015Fka okul kullan\u0131c\u0131s\u0131 y\xF6netilemez." });
      if (actor.role === "SCHOOL_ADMIN" && target.role !== "TEACHER") return res.status(403).json({ error: "Okul y\xF6neticisi yaln\u0131zca \xF6\u011Fretmenleri y\xF6netebilir." });
      if (actor.role === "SCHOOL_ADMIN" && (id === actor.id || role && role !== "TEACHER" || schoolId && schoolId !== actor.school_id)) return res.status(403).json({ error: "Okul y\xF6neticisi yaln\u0131zca kendi okulundaki \xF6\u011Fretmenleri y\xF6netebilir." });
      if (action === "reset-password") {
        if (target.role === "ADMIN") return res.status(403).json({ error: "ADMIN parolas\u0131 bu i\u015Flemle s\u0131f\u0131rlanamaz." });
        const password = temporaryPassword();
        await db.execute({ sql: `UPDATE users SET password_hash=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`, args: [hashPassword(password), id] });
        await db.execute({ sql: `DELETE FROM sessions WHERE user_id=?`, args: [id] });
        await writeAudit(actor.id, "user", id, "password_reset");
        return res.status(200).json({ temporaryPassword: password });
      }
      if (action === "assign-group") {
        if (!["TEACHER", "STUDENT"].includes(String(target.role)) || !groupId) return res.status(400).json({ error: "\xD6\u011Fretmen/\xF6\u011Frenci ve grup se\xE7ilmelidir." });
        const group = await db.execute({ sql: `SELECT id,school_id FROM project_groups WHERE id=?`, args: [groupId] });
        if (!group.rows[0] || group.rows[0].school_id !== target.school_id) return res.status(403).json({ error: "Grup \xF6\u011Fretmenin okuluna ait olmal\u0131d\u0131r." });
        if (target.role === "STUDENT") {
          await db.execute({ sql: `UPDATE students SET group_id=?,grade_level=(SELECT grade_level FROM project_groups WHERE id=?) WHERE user_id=?`, args: [groupId, groupId, id] });
          await writeAudit(actor.id, "user", id, "group_assigned", { group_id: groupId });
          return res.status(200).json({ success: true });
        }
        const teacher = await db.execute({ sql: `SELECT id FROM teachers WHERE user_id=?`, args: [id] });
        if (!teacher.rows[0]) return res.status(409).json({ error: "\xD6\u011Fretmen profili bulunamad\u0131." });
        await db.execute({ sql: `UPDATE project_groups SET teacher_id=? WHERE id=?`, args: [teacher.rows[0].id, groupId] });
        await writeAudit(actor.id, "user", id, "group_assigned", { group_id: groupId });
        return res.status(200).json({ success: true });
      }
      const nextRole = role || target.role;
      const nextSchool = actor.role === "SCHOOL_ADMIN" ? actor.school_id : schoolId === void 0 ? target.school_id : schoolId;
      if (!ROLES.includes(nextRole)) return res.status(400).json({ error: "Ge\xE7ersiz rol." });
      if (actor.role === "SCHOOL_ADMIN" && nextRole !== "TEACHER") return res.status(403).json({ error: "Okul y\xF6neticisi rol y\xFCkseltemez." });
      if (nextRole !== "ADMIN" && !nextSchool) return res.status(400).json({ error: "Bu rol i\xE7in okul zorunludur." });
      if (nextSchool) {
        const school = await db.execute({ sql: `SELECT is_active FROM schools WHERE id=?`, args: [nextSchool] });
        if (!school.rows[0] || Number(school.rows[0].is_active) !== 1) return res.status(400).json({ error: "Aktif okul se\xE7ilmelidir." });
      }
      if (nextRole === "STUDENT") {
        const studentProfile = await db.execute({ sql: `SELECT id FROM students WHERE user_id=?`, args: [id] });
        if (!studentProfile.rows[0]) return res.status(409).json({ error: "\xD6\u011Frenci rol\xFC i\xE7in anonim kat\u0131l\u0131mc\u0131 profili olu\u015Fturulmal\u0131d\u0131r." });
      }
      if (target.role === "TEACHER" && nextRole === "TEACHER" && nextSchool !== target.school_id) {
        await db.execute({ sql: `UPDATE project_groups SET teacher_id=NULL WHERE teacher_id IN (SELECT id FROM teachers WHERE user_id=?)`, args: [id] });
      }
      if (target.role === "TEACHER" && nextRole !== "TEACHER") {
        await db.execute({ sql: `UPDATE project_groups SET teacher_id=NULL WHERE teacher_id IN (SELECT id FROM teachers WHERE user_id=?)`, args: [id] });
      }
      await db.execute({ sql: `UPDATE users SET name=COALESCE(?,name),email=COALESCE(?,email),role=?,school_id=?,grade_level=COALESCE(?,grade_level),is_active=COALESCE(?,is_active),updated_at=CURRENT_TIMESTAMP WHERE id=?`, args: [name?.trim() || null, email?.trim()?.toLowerCase() || null, nextRole, nextSchool, gradeLevel || null, isActive === void 0 ? null : Number(Boolean(isActive)), id] });
      if (nextRole === "TEACHER") {
        const teacherProfile = await db.execute({ sql: `SELECT id FROM teachers WHERE user_id=?`, args: [id] });
        if (!teacherProfile.rows.length) await db.execute({ sql: `INSERT INTO teachers(id,user_id,branch,role,data_status) VALUES(?,?,?,'Teacher',?)`, args: [randomUUID7(), id, "Belirtilmedi", String(target.data_status || "DEMO")] });
      }
      if (isActive === false) await db.execute({ sql: `DELETE FROM sessions WHERE user_id=?`, args: [id] });
      await writeAudit(actor.id, "user", id, isActive === false ? "deactivated" : "updated", { role: nextRole, school_id: nextSchool });
      return res.status(200).json({ success: true });
    }
    return res.status(405).json({ error: "Method not allowed" });
  } catch (error) {
    if (String(error?.message || "").includes("UNIQUE")) return res.status(409).json({ error: "Bu e-posta zaten kay\u0131tl\u0131." });
    return respondDatabaseError("ADMIN_USERS", error, res);
  }
}

// server-routes/research/context.ts
async function handler18(req, res) {
  if (req.method !== "GET") return sendError(res, 405, "Method not allowed");
  const user = await getAuthUser(req);
  if (!user) return sendError(res, 401, "Unauthorized");
  const schoolVisible = await demoVisibilityClause("s");
  const [school, cores, dimensions] = await Promise.all([
    user.school_id ? db.execute({ sql: `SELECT id,name FROM schools s WHERE id=? AND ${schoolVisible}`, args: [user.school_id] }) : Promise.resolve({ rows: [] }),
    db.execute("SELECT id,code,name FROM cores ORDER BY code"),
    db.execute("SELECT id,code,name,description FROM learning_dimensions ORDER BY code")
  ]);
  return sendJson(res, 200, { school: school.rows[0] || null, cores: cores.rows, dimensions: dimensions.rows });
}

// server-routes/research/dimensions.ts
async function handler19(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const user = await getManagementUser(req);
  if (!user) return res.status(401).json({ error: "Oturum gerekli." });
  const result = await db.execute(`SELECT id,code,name,description FROM learning_dimensions ORDER BY code`);
  return res.status(200).json({ dimensions: result.rows });
}

// src/server/idempotency.ts
import crypto2 from "crypto";
function getHeader(headers, name) {
  if (!headers) return void 0;
  const exact = headers[name];
  if (typeof exact === "string") return exact;
  const lowerName = name.toLowerCase();
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() === lowerName) {
      const value = headers[key];
      return Array.isArray(value) ? value[0] : typeof value === "string" ? value : void 0;
    }
  }
  return void 0;
}
function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    return Object.keys(value).sort().reduce((result, key) => {
      result[key] = canonicalize(value[key]);
      return result;
    }, {});
  }
  return value;
}
function hashIdempotencyRequest(body) {
  const serialized = JSON.stringify(canonicalize(body ?? {}));
  return crypto2.createHash("sha256").update(serialized).digest("hex");
}
async function findReservation(key, userId, endpoint) {
  const result = await db.execute({
    sql: `SELECT request_hash, status_code, response_body, status
          FROM idempotency_requests
          WHERE idempotency_key = ? AND user_id = ? AND endpoint = ?`,
    args: [key, userId, endpoint]
  });
  return result.rows[0] || null;
}
async function beginIdempotency(req, user, endpoint, body) {
  const rawKey = getHeader(req.headers, "Idempotency-Key");
  if (!rawKey) return { kind: "proceed", reservation: null };
  const key = rawKey.trim();
  if (!key || key.length > 128) {
    return { kind: "conflict", message: "Invalid Idempotency-Key header" };
  }
  const requestHash = hashIdempotencyRequest(body);
  for (let attempt = 0; attempt < 4; attempt++) {
    const existing = await findReservation(key, user.id, endpoint);
    if (existing) {
      if (existing.request_hash !== requestHash) {
        return { kind: "conflict", message: "Idempotency-Key was already used with different request content" };
      }
      if (existing.status === "COMPLETED") {
        let parsedBody = {};
        try {
          parsedBody = existing.response_body ? JSON.parse(existing.response_body) : {};
        } catch {
        }
        return {
          kind: "replay",
          statusCode: Number(existing.status_code),
          body: parsedBody
        };
      }
      await new Promise((resolve) => setTimeout(resolve, 25));
      continue;
    }
    try {
      await db.execute({
        sql: `INSERT INTO idempotency_requests
              (idempotency_key, user_id, endpoint, request_hash, status, created_at)
              VALUES (?, ?, ?, ?, 'PROCESSING', ?)`,
        args: [key, user.id, endpoint, requestHash, (/* @__PURE__ */ new Date()).toISOString()]
      });
      return {
        kind: "proceed",
        reservation: { key, userId: user.id, endpoint, requestHash }
      };
    } catch {
      continue;
    }
  }
  return { kind: "conflict", message: "Idempotency request is still being processed" };
}
async function completeIdempotency(reservation, statusCode, body) {
  if (!reservation) return;
  await db.execute({
    sql: `UPDATE idempotency_requests
          SET status = 'COMPLETED', status_code = ?, response_body = ?
          WHERE idempotency_key = ? AND user_id = ? AND endpoint = ?`,
    args: [statusCode, JSON.stringify(body), reservation.key, reservation.userId, reservation.endpoint]
  });
}
async function abortIdempotency(reservation) {
  if (!reservation) return;
  await db.execute({
    sql: `DELETE FROM idempotency_requests
          WHERE idempotency_key = ? AND user_id = ? AND endpoint = ?`,
    args: [reservation.key, reservation.userId, reservation.endpoint]
  });
}

// server-routes/research/instructor-observations.ts
async function handler20(req, res) {
  const user = await getAuthUser(req);
  if (!user) {
    return sendError(res, 401, "Unauthorized");
  }
  if (req.method === "GET") {
    if (isUnprivilegedRole(user)) return sendError(res, 403, "Role is not authorized to read instructor observations");
    try {
      const id = req.query?.id;
      if (id) {
        const record = await db.execute({ sql: `SELECT student_id FROM instructor_observations WHERE id = ?`, args: [id] });
        if (record.rows.length === 0) return sendError(res, 404, "Instructor observation not found");
        if (!await canReadStudentData(user, record.rows[0].student_id)) {
          return sendError(res, 403, "Unauthorized to read instructor observation");
        }
      }
      let query = `
        SELECT io.* FROM instructor_observations io
        JOIN students s ON io.student_id = s.id
        JOIN project_groups pg ON s.group_id = pg.id
      `;
      const params = [];
      const visibility = await demoVisibilityClause("io");
      if (user.role === "TEACHER") {
        const teacherId = await getTeacherId(user);
        query += " WHERE pg.school_id = ? AND pg.teacher_id = ?";
        params.push(user.school_id, teacherId);
      } else if (user.role === "STUDENT") {
        const studentId = await getOwnStudentId(user);
        if (!studentId) return sendError(res, 403, "Student record not found");
        query += " WHERE io.student_id = ?";
        params.push(studentId);
      } else if (user.role !== "ADMIN") {
        return sendError(res, 403, "Role is not authorized to read instructor observations");
      }
      query += params.length ? ` AND ${visibility}` : ` WHERE ${visibility}`;
      if (id) {
        query += " AND io.id = ?";
        params.push(id);
      }
      const result = await db.execute({ sql: query, args: params });
      return sendJson(res, 200, { instructorObservations: result.rows });
    } catch (err) {
      return sendError(res, 500, err.message);
    }
  }
  if (req.method === "POST") {
    if (isUnprivilegedRole(user) || user.role === "STUDENT") {
      return sendError(res, 403, "Unauthorized to add instructor observations");
    }
    const verifiedStatus = getVerifiedDataStatus(user);
    if (!verifiedStatus) {
      return sendError(res, 400, "Invalid or unclassified user data status");
    }
    let reservation = null;
    try {
      const { id, studentId, activityId, dayNumber, participationScore, observationNotes, pedagogicalFlags } = req.body || {};
      const ioId = id || `io-${Date.now()}`;
      if (!studentId) return sendError(res, 400, "Student ID required.");
      const targetId = studentId;
      const flagsStr = Array.isArray(pedagogicalFlags) ? pedagogicalFlags.join("; ") : pedagogicalFlags || "";
      if (!await canReadStudentData(user, targetId)) {
        return sendError(res, 403, "Teacher unauthorized to add observation for student outside their assigned group");
      }
      if (!activityId || typeof observationNotes !== "string" || !observationNotes.trim()) return sendError(res, 400, "Activity and observation notes are required.");
      if (!Number.isInteger(Number(dayNumber)) || Number(dayNumber) < 1 || !Number.isInteger(Number(participationScore)) || Number(participationScore) < 1 || Number(participationScore) > 4) return sendError(res, 400, "Day number and participation score are invalid.");
      const idempotency = await beginIdempotency(req, user, "research/instructor-observations", req.body || {});
      if (idempotency.kind === "replay") return sendJson(res, idempotency.statusCode, idempotency.body);
      if (idempotency.kind === "conflict") return sendError(res, 409, idempotency.message);
      reservation = idempotency.reservation;
      if (id) {
        const existing = await db.execute({ sql: `SELECT student_id FROM instructor_observations WHERE id = ?`, args: [id] });
        if (existing.rows.length === 0) {
          await abortIdempotency(reservation);
          return sendError(res, 404, "Instructor observation not found");
        }
        if (!await canReadStudentData(user, existing.rows[0].student_id) || targetId !== existing.rows[0].student_id) {
          await abortIdempotency(reservation);
          return sendError(res, 403, "Unauthorized to modify this instructor observation");
        }
        await db.execute({
          sql: `UPDATE instructor_observations SET student_id = ?, teacher_id = ?, activity_id = ?, day_number = ?, participation_score = ?, observation_notes = ?, pedagogical_flags = ?, data_status = ? WHERE id = ?`,
          args: [targetId, user.id, activityId, Number(dayNumber), Number(participationScore), observationNotes.trim(), flagsStr, verifiedStatus, id]
        });
      } else {
        await db.execute({
          sql: `INSERT INTO instructor_observations (id, student_id, teacher_id, activity_id, day_number, participation_score, observation_notes, pedagogical_flags, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [ioId, targetId, user.id, activityId, Number(dayNumber), Number(participationScore), observationNotes.trim(), flagsStr, verifiedStatus]
        });
      }
      const responseBody = { success: true, id: ioId, data_status: verifiedStatus };
      await completeIdempotency(reservation, 201, responseBody);
      return sendJson(res, 201, responseBody);
    } catch (err) {
      await abortIdempotency(reservation);
      return sendError(res, 500, err.message);
    }
  }
  if (req.method === "DELETE") {
    if (isUnprivilegedRole(user) || user.role === "STUDENT") return sendError(res, 403, "Role is not authorized to delete instructor observations");
    const id = req.body?.id || req.query?.id;
    if (!id) return sendError(res, 400, "Instructor observation ID required");
    const record = await db.execute({ sql: `SELECT student_id FROM instructor_observations WHERE id = ?`, args: [id] });
    if (record.rows.length === 0) return sendError(res, 404, "Instructor observation not found");
    if (!await canReadStudentData(user, record.rows[0].student_id)) return sendError(res, 403, "Unauthorized to delete instructor observation");
    await db.execute({ sql: `DELETE FROM instructor_observations WHERE id = ?`, args: [id] });
    return sendJson(res, 200, { success: true });
  }
  return sendError(res, 405, "Method not allowed");
}

// server-routes/research/map-points.ts
async function handler21(req, res) {
  const user = await getAuthUser(req);
  if (!user) {
    return sendError(res, 401, "Unauthorized");
  }
  if (req.method === "GET") {
    if (isUnprivilegedRole(user)) {
      return sendError(res, 403, "Role is not authorized to read map points");
    }
    try {
      const id = req.query?.id;
      let query = "SELECT mp.* FROM map_points mp";
      const params = [];
      if (id) {
        const record = await db.execute({ sql: `SELECT school_id FROM map_points WHERE id = ?`, args: [id] });
        if (record.rows.length === 0) return sendError(res, 404, "Map point not found");
        if (user.role !== "ADMIN" && user.role !== "STUDENT" && !await canTeacherAccessSchool(user, record.rows[0].school_id)) {
          return sendError(res, 403, "Unauthorized to read map point");
        }
        if (user.role === "STUDENT" && record.rows[0].school_id !== user.school_id) {
          return sendError(res, 403, "Unauthorized to read map point");
        }
      }
      if (user.role === "STUDENT") {
        query += " WHERE school_id = ?";
        params.push(user.school_id);
      } else if (user.role === "TEACHER") {
        query += ` WHERE EXISTS (
          SELECT 1 FROM project_groups pg
          JOIN teachers t ON pg.teacher_id = t.id
          WHERE pg.school_id = map_points.school_id AND t.user_id = ?
        )`;
        params.push(user.id);
      } else if (user.role !== "ADMIN") {
        return sendError(res, 403, "Role is not authorized to read map points");
      }
      query += query.includes(" WHERE ") ? ` AND ${await demoVisibilityClause("mp")}` : ` WHERE ${await demoVisibilityClause("mp")}`;
      if (id) {
        query += " AND mp.id = ?";
        params.push(id);
      }
      const result = await db.execute({ sql: query, args: params });
      return sendJson(res, 200, {
        mapPoints: result.rows.map((r) => ({
          ...r,
          details: typeof r.details === "string" ? JSON.parse(r.details) : r.details
        }))
      });
    } catch (err) {
      return sendError(res, 500, err.message);
    }
  }
  if (req.method === "POST") {
    if (isUnprivilegedRole(user) || user.role === "STUDENT") {
      return sendError(res, 403, "Role is not authorized to modify map points");
    }
    let reservation = null;
    try {
      const { id, schoolId, activityId, coreId, title, layerType, latitude, longitude, details } = req.body || {};
      const mpId = id || `mp-${Date.now()}`;
      const detailsStr = typeof details === "object" ? JSON.stringify(details) : details || "{}";
      const verifiedDataStatus = getVerifiedDataStatus(user);
      if (!verifiedDataStatus) return sendError(res, 400, "Invalid or unclassified user data status");
      const targetSchoolId = user.role === "ADMIN" ? schoolId || user.school_id : user.school_id;
      if (!targetSchoolId) return sendError(res, 403, "School scope is required");
      if (schoolId && schoolId !== targetSchoolId) {
        return sendError(res, 403, "Cannot create or modify map points outside your school scope");
      }
      if (user.role === "TEACHER" && !await canTeacherAccessSchool(user, targetSchoolId)) {
        return sendError(res, 403, "Teacher is not authorized for this school");
      }
      const idempotency = await beginIdempotency(req, user, "research/map-points", req.body || {});
      if (idempotency.kind === "replay") return sendJson(res, idempotency.statusCode, idempotency.body);
      if (idempotency.kind === "conflict") return sendError(res, 409, idempotency.message);
      reservation = idempotency.reservation;
      if (id) {
        const existing = await db.execute({
          sql: `SELECT id, school_id FROM map_points WHERE id = ?`,
          args: [id]
        });
        if (existing.rows.length === 0) {
          await abortIdempotency(reservation);
          return sendError(res, 404, "Map point not found");
        }
        if (user.role !== "ADMIN" && existing.rows[0].school_id !== targetSchoolId) {
          await abortIdempotency(reservation);
          return sendError(res, 403, "Cannot modify map point outside your school scope");
        }
        await db.execute({
          sql: `UPDATE map_points SET school_id = ?, activity_id = ?, core_id = ?, title = ?, layer_type = ?, latitude = ?, longitude = ?, details = ?, data_status = ? WHERE id = ?`,
          args: [targetSchoolId, activityId || null, coreId || "core-001", title, layerType || "TREE", latitude, longitude, detailsStr, verifiedDataStatus, id]
        });
      } else {
        await db.execute({
          sql: `INSERT INTO map_points (id, school_id, activity_id, core_id, title, layer_type, latitude, longitude, details, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [mpId, targetSchoolId, activityId || null, coreId || "core-001", title, layerType || "TREE", latitude, longitude, detailsStr, verifiedDataStatus]
        });
      }
      const responseBody = { success: true, id: mpId, data_status: verifiedDataStatus };
      await completeIdempotency(reservation, 201, responseBody);
      return sendJson(res, 201, responseBody);
    } catch (err) {
      await abortIdempotency(reservation);
      return sendError(res, 500, err.message);
    }
  }
  if (req.method === "DELETE") {
    if (isUnprivilegedRole(user) || user.role === "STUDENT") return sendError(res, 403, "Role is not authorized to delete map points");
    const id = req.body?.id || req.query?.id;
    if (!id) return sendError(res, 400, "Map point ID required");
    const record = await db.execute({ sql: `SELECT school_id FROM map_points WHERE id = ?`, args: [id] });
    if (record.rows.length === 0) return sendError(res, 404, "Map point not found");
    if (user.role !== "ADMIN" && !await canTeacherAccessSchool(user, record.rows[0].school_id)) {
      return sendError(res, 403, "Unauthorized to delete map point");
    }
    await db.execute({ sql: `DELETE FROM map_points WHERE id = ?`, args: [id] });
    return sendJson(res, 200, { success: true });
  }
  return sendError(res, 405, "Method not allowed");
}

// server-routes/research/measurements.ts
async function handler22(req, res) {
  const user = await getAuthUser(req);
  if (!user) {
    return sendError(res, 401, "Unauthorized");
  }
  if (req.method === "GET") {
    if (isUnprivilegedRole(user)) {
      return sendError(res, 403, "Role is not authorized to read research data");
    }
    try {
      let query = `
        SELECT m.* FROM measurements m
        JOIN observations o ON m.observation_id = o.id
      `;
      const params = [];
      const visibility = await demoVisibilityClause("m");
      const id = req.query?.id;
      if (id) {
        const record = await db.execute({
          sql: `SELECT o.student_id FROM measurements m JOIN observations o ON m.observation_id = o.id WHERE m.id = ?`,
          args: [id]
        });
        if (record.rows.length === 0) return sendError(res, 404, "Measurement not found");
        if (!await canReadStudentData(user, record.rows[0].student_id)) {
          return sendError(res, 403, "Unauthorized to read measurement");
        }
      }
      if (user.role === "STUDENT") {
        const studentId = await getOwnStudentId(user);
        query += " WHERE o.student_id = ?";
        params.push(studentId);
      } else if (user.role === "TEACHER") {
        const teacherId = await getTeacherId(user);
        query += ` WHERE EXISTS (
          SELECT 1 FROM students s
          JOIN project_groups pg ON s.group_id = pg.id
          JOIN teachers t ON pg.teacher_id = t.id
          WHERE s.id = o.student_id AND pg.school_id = ? AND t.id = ? AND t.user_id = ?
        )`;
        params.push(user.school_id, teacherId, user.id);
      } else if (user.role !== "ADMIN") {
        return sendError(res, 403, "Role is not authorized to read measurements");
      }
      query += params.length ? ` AND ${visibility}` : ` WHERE ${visibility}`;
      if (id) {
        query += " AND m.id = ?";
        params.push(id);
      }
      const result = await db.execute({ sql: query, args: params });
      return sendJson(res, 200, { measurements: result.rows });
    } catch (err) {
      return sendError(res, 500, err.message);
    }
  }
  if (req.method === "POST") {
    if (isUnprivilegedRole(user)) {
      return sendError(res, 403, "Role is not authorized to modify research data");
    }
    const verifiedStatus = getVerifiedDataStatus(user);
    if (!verifiedStatus) {
      return sendError(res, 400, "Invalid or unclassified user data status");
    }
    let reservation = null;
    try {
      const { id, observationId, variableName, value, unit, method } = req.body || {};
      const mId = id || `m-${Date.now()}`;
      if (!observationId) return sendError(res, 400, "Observation ID required");
      if (typeof variableName !== "string" || !variableName.trim() || typeof unit !== "string" || !unit.trim() || typeof method !== "string" || !method.trim() || value === "" || value === null || value === void 0 || !Number.isFinite(Number(value))) return sendError(res, 400, "Measurement variable, finite value, unit, and method are required.");
      const observation = await db.execute({
        sql: `SELECT id, student_id FROM observations WHERE id = ?`,
        args: [observationId]
      });
      if (observation.rows.length === 0) return sendError(res, 404, "Observation not found");
      if (!await canReadStudentData(user, observation.rows[0].student_id)) {
        return sendError(res, 403, "Unauthorized to modify measurement for this observation");
      }
      const idempotency = await beginIdempotency(req, user, "research/measurements", req.body || {});
      if (idempotency.kind === "replay") return sendJson(res, idempotency.statusCode, idempotency.body);
      if (idempotency.kind === "conflict") return sendError(res, 409, idempotency.message);
      reservation = idempotency.reservation;
      if (id) {
        const existing = await db.execute({
          sql: `SELECT m.id, o.student_id FROM measurements m JOIN observations o ON m.observation_id = o.id WHERE m.id = ?`,
          args: [id]
        });
        if (existing.rows.length === 0) {
          await abortIdempotency(reservation);
          return sendError(res, 404, "Measurement not found");
        }
        if (!await canReadStudentData(user, existing.rows[0].student_id)) {
          await abortIdempotency(reservation);
          return sendError(res, 403, "Unauthorized to modify existing measurement");
        }
        await db.execute({
          sql: `UPDATE measurements SET observation_id = ?, variable_name = ?, value = ?, unit = ?, method = ?, data_status = ? WHERE id = ?`,
          args: [observationId, variableName.trim(), Number(value), unit.trim(), method.trim(), verifiedStatus, id]
        });
      } else {
        await db.execute({
          sql: `INSERT INTO measurements (id, observation_id, variable_name, value, unit, method, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          args: [mId, observationId, variableName.trim(), Number(value), unit.trim(), method.trim(), verifiedStatus]
        });
      }
      const responseBody = { success: true, id: mId, data_status: verifiedStatus };
      await completeIdempotency(reservation, 201, responseBody);
      return sendJson(res, 201, responseBody);
    } catch (err) {
      await abortIdempotency(reservation);
      return sendError(res, 500, err.message);
    }
  }
  if (req.method === "DELETE") {
    if (isUnprivilegedRole(user)) {
      return sendError(res, 403, "Role is not authorized to modify research data");
    }
    try {
      const { id } = req.body || req.query || {};
      if (!id) return sendError(res, 400, "Measurement ID required");
      const record = await db.execute({
        sql: `SELECT o.student_id FROM measurements m JOIN observations o ON m.observation_id = o.id WHERE m.id = ?`,
        args: [id]
      });
      if (record.rows.length === 0) return sendError(res, 404, "Measurement not found");
      if (!await canReadStudentData(user, record.rows[0].student_id)) {
        return sendError(res, 403, "Unauthorized to delete measurement");
      }
      await db.execute({
        sql: `DELETE FROM measurements WHERE id = ?`,
        args: [id]
      });
      return sendJson(res, 200, { success: true });
    } catch (err) {
      return sendError(res, 500, err.message);
    }
  }
  return sendError(res, 405, "Method not allowed");
}

// server-routes/research/observations.ts
async function handler23(req, res) {
  const user = await getAuthUser(req);
  if (!user) {
    return sendError(res, 401, "Unauthorized");
  }
  if (req.method === "GET") {
    if (isUnprivilegedRole(user)) return sendError(res, 403, "Role is not authorized to read observations");
    try {
      const id = req.query?.id;
      if (id) {
        const record = await db.execute({ sql: `SELECT student_id FROM observations WHERE id = ?`, args: [id] });
        if (record.rows.length === 0) return sendError(res, 404, "Observation not found");
        if (!await canReadStudentData(user, record.rows[0].student_id)) {
          return sendError(res, 403, "Unauthorized to read observation");
        }
      }
      let query = `
        SELECT o.* FROM observations o
        JOIN students s ON o.student_id = s.id
        JOIN project_groups pg ON s.group_id = pg.id
      `;
      const params = [];
      const visibility = await demoVisibilityClause("o");
      if (user.role === "STUDENT") {
        const studentId = await getOwnStudentId(user);
        if (!studentId) return sendError(res, 403, "Student record not found");
        query += " WHERE o.student_id = ?";
        params.push(studentId);
      } else if (user.role === "TEACHER") {
        const teacherId = await getTeacherId(user);
        query += " WHERE pg.school_id = ? AND pg.teacher_id = ?";
        params.push(user.school_id, teacherId);
      } else if (user.role !== "ADMIN") {
        return sendError(res, 403, "Role is not authorized to read observations");
      }
      query += params.length ? ` AND ${visibility}` : ` WHERE ${visibility}`;
      if (id) {
        query += " AND o.id = ?";
        params.push(id);
      }
      const result = await db.execute({ sql: query, args: params });
      return sendJson(res, 200, { observations: result.rows });
    } catch (err) {
      return sendError(res, 500, err.message);
    }
  }
  if (req.method === "POST") {
    if (isUnprivilegedRole(user)) {
      return sendError(res, 403, "Role is not authorized to modify research data");
    }
    const verifiedStatus = getVerifiedDataStatus(user);
    if (!verifiedStatus) {
      return sendError(res, 400, "Invalid or unclassified user data status");
    }
    let reservation = null;
    try {
      const { id, studentId, activityId, coreId, observationText, latitude, longitude } = req.body || {};
      const obsId = id || `obs-${Date.now()}`;
      if (id) {
        const existing = await db.execute({ sql: `SELECT student_id FROM observations WHERE id = ?`, args: [id] });
        if (existing.rows.length && (!await canReadStudentData(user, existing.rows[0].student_id) || studentId && studentId !== existing.rows[0].student_id)) return sendError(res, 403, "Unauthorized to modify this observation");
      }
      const hasCoordinates = latitude !== void 0 && latitude !== null && longitude !== void 0 && longitude !== null;
      if (hasCoordinates && (!Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude)) || Number(latitude) < -90 || Number(latitude) > 90 || Number(longitude) < -180 || Number(longitude) > 180)) return sendError(res, 400, "Coordinates are invalid.");
      let targetStudentId = null;
      if (user.role === "STUDENT") {
        targetStudentId = await getOwnStudentId(user);
        if (!targetStudentId) return sendError(res, 403, "Student record not found");
      } else if (user.role === "TEACHER") {
        const targetId = studentId;
        if (!targetId || !await canReadStudentData(user, targetId)) {
          return sendError(res, 403, "Teacher unauthorized to add observation for student outside their school scope");
        }
        targetStudentId = targetId;
      } else if (user.role === "ADMIN") {
        if (!studentId) return sendError(res, 400, "Student ID required");
        targetStudentId = studentId;
      } else {
        return sendError(res, 403, "Role is not authorized to create observations");
      }
      if (!activityId || !coreId || typeof observationText !== "string" || !observationText.trim()) return sendError(res, 400, "Activity, learning area, and observation text are required.");
      const idempotency = await beginIdempotency(req, user, "research/observations", req.body || {});
      if (idempotency.kind === "replay") return sendJson(res, idempotency.statusCode, idempotency.body);
      if (idempotency.kind === "conflict") return sendError(res, 409, idempotency.message);
      reservation = idempotency.reservation;
      if (id) {
        const existing = await db.execute({ sql: `SELECT student_id FROM observations WHERE id = ?`, args: [id] });
        if (existing.rows.length === 0) {
          await abortIdempotency(reservation);
          return sendError(res, 404, "Observation not found");
        }
        if (!await canReadStudentData(user, existing.rows[0].student_id) || targetStudentId !== existing.rows[0].student_id) {
          await abortIdempotency(reservation);
          return sendError(res, 403, "Unauthorized to modify this observation");
        }
        await db.execute({
          sql: `UPDATE observations SET student_id = ?, activity_id = ?, core_id = ?, observation_text = ?, latitude = ?, longitude = ?, data_status = ? WHERE id = ?`,
          args: [targetStudentId, activityId, coreId, observationText.trim(), hasCoordinates ? Number(latitude) : null, hasCoordinates ? Number(longitude) : null, verifiedStatus, id]
        });
      } else {
        await db.execute({
          sql: `INSERT INTO observations (id, student_id, activity_id, core_id, observation_text, latitude, longitude, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [obsId, targetStudentId, activityId, coreId, observationText.trim(), hasCoordinates ? Number(latitude) : null, hasCoordinates ? Number(longitude) : null, verifiedStatus]
        });
      }
      const responseBody = { success: true, id: obsId, data_status: verifiedStatus };
      await completeIdempotency(reservation, 201, responseBody);
      return sendJson(res, 201, responseBody);
    } catch (err) {
      await abortIdempotency(reservation);
      return sendError(res, 500, err.message);
    }
  }
  if (req.method === "DELETE") {
    if (isUnprivilegedRole(user)) return sendError(res, 403, "Role is not authorized to delete observations");
    const id = req.body?.id || req.query?.id;
    if (!id) return sendError(res, 400, "Observation ID required");
    const record = await db.execute({ sql: `SELECT student_id FROM observations WHERE id = ?`, args: [id] });
    if (record.rows.length === 0) return sendError(res, 404, "Observation not found");
    if (!await canReadStudentData(user, record.rows[0].student_id)) return sendError(res, 403, "Unauthorized to delete observation");
    await db.execute({ sql: `DELETE FROM observations WHERE id = ?`, args: [id] });
    return sendJson(res, 200, { success: true });
  }
  return sendError(res, 405, "Method not allowed");
}

// server-routes/research/participants.ts
import { randomBytes as randomBytes5 } from "crypto";
async function handler24(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const user = await getManagementUser(req);
  if (!user) return res.status(401).json({ error: "Oturum gerekli." });
  if (!["ADMIN", "TEACHER"].includes(user.role)) return res.status(403).json({ error: "Kat\u0131l\u0131mc\u0131 listesi \xF6\u011Fretmen ve ADMIN rol\xFCne a\xE7\u0131kt\u0131r." });
  const sv = await demoVisibilityClause("st"), gv = await demoVisibilityClause("g");
  const where = user.role === "ADMIN" ? "" : "WHERE t.user_id=?";
  const andWhere = where ? "AND" : "WHERE";
  const base = `SELECT st.id,st.grade_level,st.group_id,pm.participant_code FROM students st LEFT JOIN student_participant_map pm ON pm.student_id=st.id LEFT JOIN project_groups g ON g.id=st.group_id LEFT JOIN teachers t ON t.id=g.teacher_id ${where} ${andWhere} ${sv} AND ${gv}`;
  const args = user.role === "ADMIN" ? [] : [user.id];
  const result = await db.execute({ sql: `${base} ORDER BY st.id`, args });
  for (const row of result.rows) if (!row.participant_code) await db.execute({ sql: `INSERT OR IGNORE INTO student_participant_map(student_id,participant_code) VALUES(?,?)`, args: [row.id, `P-${randomBytes5(4).toString("hex").slice(0, 5).toUpperCase()}`] });
  const refreshed = await db.execute({ sql: `${base} ORDER BY st.id`, args });
  return res.status(200).json({ students: refreshed.rows });
}

// server-routes/research/predictions.ts
import { randomUUID as randomUUID8 } from "crypto";
function cookie(header = "") {
  const part = header.split(";").map((x) => x.trim()).find((x) => x.startsWith("dostluk_session="));
  return part?.slice("dostluk_session=".length) || "";
}
async function handler25(req, res) {
  const user = await getSessionUser(cookie(req.headers.cookie || ""));
  if (!user) return res.status(401).json({ error: "Oturum gerekli." });
  if (req.method === "GET") {
    const visible = await demoVisibilityClause("p");
    if (user.role === "STUDENT") {
      const own = await getStudentIdForUser(user.id);
      if (!own) return res.status(403).json({ error: "Kat\u0131l\u0131mc\u0131 kayd\u0131 bulunamad\u0131." });
      const rows = await db.execute({ sql: `SELECT p.* FROM predictions p WHERE p.student_id=? AND ${visible}`, args: [own] });
      return res.status(200).json({ predictions: rows.rows });
    }
    if (user.role === "TEACHER") {
      const rows = await db.execute({ sql: `SELECT p.* FROM predictions p JOIN students s ON s.id=p.student_id JOIN project_groups g ON g.id=s.group_id JOIN teachers t ON t.id=g.teacher_id WHERE t.user_id=? AND ${visible}`, args: [user.id] });
      return res.status(200).json({ predictions: rows.rows });
    }
    if (user.role === "ADMIN") {
      const rows = await db.execute(`SELECT p.* FROM predictions p WHERE ${visible}`);
      return res.status(200).json({ predictions: rows.rows });
    }
    if (user.role === "DEMO_VIEWER") {
      const rows = await db.execute(`SELECT p.* FROM predictions p WHERE p.data_status='DEMO' AND ${visible}`);
      return res.status(200).json({ predictions: rows.rows });
    }
    return res.status(403).json({ error: "Tahmin verisi eri\u015Fiminiz yok." });
  }
  if (req.method === "POST") {
    if (isUnprivilegedRole(user)) return res.status(403).json({ error: "Yazma yetkisi yok." });
    const verified = getVerifiedDataStatus(user);
    if (!verified) return res.status(400).json({ error: "Veri stat\xFCs\xFC do\u011Frulanamad\u0131." });
    const { activityId, predictionText, studentId } = req.body || {};
    if (!activityId || typeof predictionText !== "string" || predictionText.trim().length < 3) return res.status(400).json({ error: "Etkinlik ve tahmin metni gerekli." });
    let target = null;
    if (user.role === "STUDENT") target = await getStudentIdForUser(user.id);
    else if (user.role === "TEACHER") {
      if (!studentId || !await canReadStudentData(user, studentId)) return res.status(403).json({ error: "Kat\u0131l\u0131mc\u0131 kapsam d\u0131\u015F\u0131." });
      target = studentId;
    } else if (user.role === "ADMIN") target = studentId || null;
    if (!target) return res.status(400).json({ error: "Kat\u0131l\u0131mc\u0131 belirtilmelidir." });
    const activity = await db.execute({ sql: `SELECT id FROM activities WHERE id=? AND active=1`, args: [activityId] });
    if (!activity.rows.length) return res.status(400).json({ error: "Etkinlik bulunamad\u0131 veya pasif." });
    const id = randomUUID8();
    await db.execute({ sql: `INSERT INTO predictions(id,student_id,activity_id,prediction_text,data_status) VALUES(?,?,?,?,?)`, args: [id, target, activityId, predictionText.trim(), verified] });
    return res.status(201).json({ success: true, id });
  }
  return res.status(405).json({ error: "Method not allowed" });
}

// server-routes/lib/validation.ts
function validateScore(score) {
  const num = Number(score);
  if (isNaN(num) || !Number.isInteger(num) || num < 1 || num > 4) {
    return null;
  }
  return num;
}

// server-routes/research/questions.ts
async function handler26(req, res) {
  const user = await getAuthUser(req);
  if (!user) {
    return sendError(res, 401, "Unauthorized");
  }
  if (req.method === "GET") {
    if (isUnprivilegedRole(user)) return sendError(res, 403, "Role is not authorized to read questions");
    try {
      const id = req.query?.id;
      if (id) {
        const record = await db.execute({ sql: `SELECT student_id FROM questions WHERE id = ?`, args: [id] });
        if (record.rows.length === 0) return sendError(res, 404, "Question not found");
        if (!await canReadStudentData(user, record.rows[0].student_id)) {
          return sendError(res, 403, "Unauthorized to read question");
        }
      }
      let query = `
        SELECT q.* FROM questions q
        JOIN students s ON q.student_id = s.id
        JOIN project_groups pg ON s.group_id = pg.id
      `;
      const params = [];
      const visibility = await demoVisibilityClause("q");
      if (user.role === "STUDENT") {
        const studentId = await getOwnStudentId(user);
        if (!studentId) return sendError(res, 403, "Student record not found");
        query += " WHERE q.student_id = ?";
        params.push(studentId);
      } else if (user.role === "TEACHER") {
        const teacherId = await getTeacherId(user);
        query += " WHERE pg.school_id = ? AND pg.teacher_id = ?";
        params.push(user.school_id, teacherId);
      } else if (user.role !== "ADMIN") {
        return sendError(res, 403, "Role is not authorized to read questions");
      }
      query += params.length ? ` AND ${visibility}` : ` WHERE ${visibility}`;
      if (id) {
        query += " AND q.id = ?";
        params.push(id);
      }
      const result = await db.execute({ sql: query, args: params });
      return sendJson(res, 200, { questions: result.rows });
    } catch (err) {
      return sendError(res, 500, err.message);
    }
  }
  if (req.method === "POST") {
    if (isUnprivilegedRole(user)) {
      return sendError(res, 403, "Role is not authorized to modify research data");
    }
    const verifiedStatus = getVerifiedDataStatus(user);
    if (!verifiedStatus) {
      return sendError(res, 400, "Invalid or unclassified user data status");
    }
    let reservation = null;
    try {
      const { id, studentId, activityId, coreId, questionText, dayNumber } = req.body || {};
      const qId = id || `q-${Date.now()}`;
      let targetStudentId = null;
      if (user.role === "STUDENT") {
        targetStudentId = await getOwnStudentId(user);
        if (!targetStudentId) return sendError(res, 403, "Student record not found");
      } else if (user.role === "TEACHER") {
        const targetId = studentId;
        if (!targetId || !await canReadStudentData(user, targetId)) {
          return sendError(res, 403, "Teacher unauthorized to add data for student outside their school scope");
        }
        targetStudentId = targetId;
      } else if (user.role === "ADMIN") {
        targetStudentId = studentId;
        if (!targetStudentId) return sendError(res, 400, "Student ID required");
      } else {
        return sendError(res, 403, "Role is not authorized to create questions");
      }
      const idempotency = await beginIdempotency(req, user, "research/questions", req.body || {});
      if (idempotency.kind === "replay") {
        return sendJson(res, idempotency.statusCode, idempotency.body);
      }
      if (idempotency.kind === "conflict") {
        return sendError(res, 409, idempotency.message);
      }
      reservation = idempotency.reservation;
      if (id) {
        const existing = await db.execute({ sql: `SELECT student_id FROM questions WHERE id = ?`, args: [id] });
        if (existing.rows.length === 0) {
          await abortIdempotency(reservation);
          return sendError(res, 404, "Question not found");
        }
        if (!await canReadStudentData(user, existing.rows[0].student_id) || targetStudentId !== existing.rows[0].student_id) {
          await abortIdempotency(reservation);
          return sendError(res, 403, "Unauthorized to modify this question");
        }
        await db.execute({
          sql: `UPDATE questions SET student_id = ?, activity_id = ?, core_id = ?, question_text = ?, day_number = ?, data_status = ? WHERE id = ?`,
          args: [targetStudentId, activityId || null, coreId || "core-001", questionText, dayNumber || 1, verifiedStatus, id]
        });
      } else {
        await db.execute({
          sql: `INSERT INTO questions (id, student_id, activity_id, core_id, question_text, day_number, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          args: [qId, targetStudentId, activityId || null, coreId || "core-001", questionText, dayNumber || 1, verifiedStatus]
        });
      }
      const responseBody = { success: true, id: qId, data_status: verifiedStatus };
      await completeIdempotency(reservation, 201, responseBody);
      return sendJson(res, 201, responseBody);
    } catch (err) {
      await abortIdempotency(reservation);
      return sendError(res, 500, err.message);
    }
  }
  if (req.method === "PUT") {
    if (user.role !== "ADMIN" && user.role !== "TEACHER") return sendError(res, 403, "Only a teacher can review a question");
    const { id, score, feedback, status, transferredToNextResearch } = req.body || {};
    if (!id || !["APPROVED", "REJECTED", "NEEDS_REVISION", "TRANSFERRED"].includes(status)) return sendError(res, 400, "Question ID and a valid review status are required");
    const rubricScore = validateScore(score);
    if (rubricScore === null) return sendError(res, 400, "Score must be an integer from 1 to 4");
    const question = await db.execute({ sql: `SELECT student_id FROM questions WHERE id=?`, args: [id] });
    if (!question.rows[0]) return sendError(res, 404, "Question not found");
    if (!await canReadStudentData(user, question.rows[0].student_id)) return sendError(res, 403, "Question is outside your assigned groups");
    await db.execute({ sql: `UPDATE questions SET teacher_score=?,teacher_feedback=?,status=?,transferred_to_next_research=? WHERE id=?`, args: [rubricScore, feedback || null, status, Number(Boolean(transferredToNextResearch)), id] });
    return sendJson(res, 200, { success: true });
  }
  if (req.method === "DELETE") {
    if (isUnprivilegedRole(user) || user.role === "DEMO_VIEWER") return sendError(res, 403, "Role is not authorized to delete questions");
    const id = req.body?.id || req.query?.id;
    if (!id) return sendError(res, 400, "Question ID required");
    const record = await db.execute({ sql: `SELECT student_id FROM questions WHERE id = ?`, args: [id] });
    if (record.rows.length === 0) return sendError(res, 404, "Question not found");
    if (!await canReadStudentData(user, record.rows[0].student_id)) return sendError(res, 403, "Unauthorized to delete question");
    await db.execute({ sql: `DELETE FROM questions WHERE id = ?`, args: [id] });
    return sendJson(res, 200, { success: true });
  }
  return sendError(res, 405, "Method not allowed");
}

// server-routes/research/reflections.ts
async function handler27(req, res) {
  const user = await getAuthUser(req);
  if (!user) {
    return sendError(res, 401, "Unauthorized");
  }
  if (req.method === "GET") {
    if (isUnprivilegedRole(user)) return sendError(res, 403, "Role is not authorized to read reflections");
    try {
      const id = req.query?.id;
      if (id) {
        const record = await db.execute({ sql: `SELECT student_id FROM reflections WHERE id = ?`, args: [id] });
        if (record.rows.length === 0) return sendError(res, 404, "Reflection not found");
        if (!await canReadStudentData(user, record.rows[0].student_id)) {
          return sendError(res, 403, "Unauthorized to read reflection");
        }
      }
      let query = `
        SELECT r.* FROM reflections r
        JOIN students s ON r.student_id = s.id
        JOIN project_groups pg ON s.group_id = pg.id
      `;
      const params = [];
      const visibility = await demoVisibilityClause("r");
      if (user.role === "STUDENT") {
        const studentId = await getOwnStudentId(user);
        if (!studentId) return sendError(res, 403, "Student record not found");
        query += " WHERE r.student_id = ?";
        params.push(studentId);
      } else if (user.role === "TEACHER") {
        const teacherId = await getTeacherId(user);
        query += " WHERE pg.school_id = ? AND pg.teacher_id = ?";
        params.push(user.school_id, teacherId);
      } else if (user.role !== "ADMIN") {
        return sendError(res, 403, "Role is not authorized to read reflections");
      }
      query += params.length ? ` AND ${visibility}` : ` WHERE ${visibility}`;
      if (id) {
        query += " AND r.id = ?";
        params.push(id);
      }
      const result = await db.execute({ sql: query, args: params });
      return sendJson(res, 200, { reflections: result.rows });
    } catch (err) {
      return sendError(res, 500, err.message);
    }
  }
  if (req.method === "POST") {
    if (isUnprivilegedRole(user)) {
      return sendError(res, 403, "Role is not authorized to modify research data");
    }
    const verifiedStatus = getVerifiedDataStatus(user);
    if (!verifiedStatus) {
      return sendError(res, 400, "Invalid or unclassified user data status");
    }
    let reservation = null;
    try {
      const { id, studentId, activityId, learned, uncertain, newQuestion } = req.body || {};
      const refId = id || `ref-${Date.now()}`;
      if (!activityId || typeof learned !== "string" || !learned.trim() || typeof uncertain !== "string" || !uncertain.trim()) return sendError(res, 400, "Activity and both reflection responses are required.");
      let targetStudentId = null;
      if (user.role === "STUDENT") {
        targetStudentId = await getOwnStudentId(user);
        if (!targetStudentId) return sendError(res, 403, "Student record not found");
      } else if (user.role === "TEACHER") {
        const targetId = studentId;
        if (!targetId || !await canReadStudentData(user, targetId)) {
          return sendError(res, 403, "Teacher unauthorized to add reflection for student outside their school scope");
        }
        targetStudentId = targetId;
      } else if (user.role === "ADMIN") {
        if (!studentId) return sendError(res, 400, "Student ID required");
        targetStudentId = studentId;
      } else {
        return sendError(res, 403, "Role is not authorized to create reflections");
      }
      const idempotency = await beginIdempotency(req, user, "research/reflections", req.body || {});
      if (idempotency.kind === "replay") return sendJson(res, idempotency.statusCode, idempotency.body);
      if (idempotency.kind === "conflict") return sendError(res, 409, idempotency.message);
      reservation = idempotency.reservation;
      if (id) {
        const existing = await db.execute({ sql: `SELECT student_id FROM reflections WHERE id = ?`, args: [id] });
        if (existing.rows.length === 0) {
          await abortIdempotency(reservation);
          return sendError(res, 404, "Reflection not found");
        }
        if (!await canReadStudentData(user, existing.rows[0].student_id) || targetStudentId !== existing.rows[0].student_id) {
          await abortIdempotency(reservation);
          return sendError(res, 403, "Unauthorized to modify this reflection");
        }
        await db.execute({
          sql: `UPDATE reflections SET student_id = ?, activity_id = ?, learned = ?, uncertain = ?, new_question = ?, data_status = ? WHERE id = ?`,
          args: [targetStudentId, activityId, learned.trim(), uncertain.trim(), typeof newQuestion === "string" && newQuestion.trim() ? newQuestion.trim() : null, verifiedStatus, id]
        });
      } else {
        await db.execute({
          sql: `INSERT INTO reflections (id, student_id, activity_id, learned, uncertain, new_question, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          args: [refId, targetStudentId, activityId, learned.trim(), uncertain.trim(), typeof newQuestion === "string" && newQuestion.trim() ? newQuestion.trim() : null, verifiedStatus]
        });
      }
      const responseBody = { success: true, id: refId, data_status: verifiedStatus };
      await completeIdempotency(reservation, 201, responseBody);
      return sendJson(res, 201, responseBody);
    } catch (err) {
      await abortIdempotency(reservation);
      return sendError(res, 500, err.message);
    }
  }
  if (req.method === "DELETE") {
    if (isUnprivilegedRole(user)) return sendError(res, 403, "Role is not authorized to delete reflections");
    const id = req.body?.id || req.query?.id;
    if (!id) return sendError(res, 400, "Reflection ID required");
    const record = await db.execute({ sql: `SELECT student_id FROM reflections WHERE id = ?`, args: [id] });
    if (record.rows.length === 0) return sendError(res, 404, "Reflection not found");
    if (!await canReadStudentData(user, record.rows[0].student_id)) return sendError(res, 403, "Unauthorized to delete reflection");
    await db.execute({ sql: `DELETE FROM reflections WHERE id = ?`, args: [id] });
    return sendJson(res, 200, { success: true });
  }
  return sendError(res, 405, "Method not allowed");
}

// server-routes/research/rubrics.ts
async function handler28(req, res) {
  const user = await getAuthUser(req);
  if (!user) {
    return sendError(res, 401, "Unauthorized");
  }
  if (req.method === "GET") {
    try {
      if (user.role === "SCHOOL_ADMIN") {
        return sendError(res, 403, "School administrator rubric access is not enabled");
      }
      let query = `
        SELECT r.* FROM rubric_scores r
        JOIN students s ON r.student_id = s.id
        JOIN project_groups pg ON s.group_id = pg.id
      `;
      const params = [];
      if (user.role === "STUDENT") {
        query += " WHERE r.student_id = ? OR s.user_id = ?";
        params.push(user.id === "usr-stu-001" ? "stu-001" : user.id, user.id);
      } else if (user.role === "TEACHER") {
        query += " JOIN teachers t ON pg.teacher_id = t.id WHERE t.user_id = ?";
        params.push(user.id);
      } else if (user.role === "DEMO_VIEWER") {
        query += " WHERE r.data_status = 'DEMO'";
      } else if (user.role !== "ADMIN") {
        return sendError(res, 403, "Unauthorized to read rubric scores");
      }
      query += query.includes(" WHERE ") ? ` AND ${await demoVisibilityClause("r")}` : ` WHERE ${await demoVisibilityClause("r")}`;
      const result = await db.execute({ sql: query, args: params });
      return sendJson(res, 200, { rubricScores: result.rows });
    } catch (err) {
      return sendError(res, 500, err.message);
    }
  }
  if (req.method === "POST") {
    if (user.role !== "ADMIN" && user.role !== "TEACHER") {
      return sendError(res, 403, "Unauthorized to save rubric scores");
    }
    const verifiedStatus = getVerifiedDataStatus(user);
    if (!verifiedStatus) {
      return sendError(res, 400, "Invalid or unclassified user data status");
    }
    try {
      const { id, studentId, activityId, dimensionId, score, feedback } = req.body || {};
      const numScore = validateScore(score);
      if (numScore === null) {
        return sendError(res, 400, "Invalid score. Must be an integer between 1 and 4.");
      }
      if (!studentId || !dimensionId || !activityId) {
        return sendError(res, 400, "studentId, activityId, and dimensionId are required.");
      }
      const rubId = id || `rub-${Date.now()}`;
      const targetId = studentId;
      if (user.role === "TEACHER") {
        const stuCheck = await db.execute({
          sql: `SELECT s.id FROM students s JOIN project_groups pg ON s.group_id = pg.id JOIN teachers t ON pg.teacher_id = t.id WHERE s.id = ? AND t.user_id = ?`,
          args: [targetId, user.id]
        });
        if (stuCheck.rows.length === 0) {
          return sendError(res, 403, "Teacher unauthorized to add rubric for student outside their school scope");
        }
      }
      await db.execute({
        sql: `INSERT INTO rubric_scores (id, student_id, activity_id, dimension_id, score, teacher_id, feedback, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [rubId, targetId, activityId, dimensionId, numScore, user.id, feedback || null, verifiedStatus]
      });
      return sendJson(res, 201, { success: true, id: rubId, data_status: verifiedStatus });
    } catch (err) {
      return sendError(res, 500, err.message);
    }
  }
  if (req.method === "PUT" || req.method === "DELETE") {
    if (user.role !== "ADMIN" && user.role !== "TEACHER") {
      return sendError(res, 403, "Unauthorized to modify rubric scores");
    }
    try {
      const { id, score, feedback } = req.body || req.query || {};
      if (!id) return sendError(res, 400, "Rubric ID required");
      if (user.role === "TEACHER") {
        const checkRubric = await db.execute({
          sql: `
            SELECT r.id FROM rubric_scores r
            JOIN students s ON r.student_id = s.id
            JOIN project_groups pg ON s.group_id = pg.id
            JOIN teachers t ON pg.teacher_id = t.id
            WHERE r.id = ? AND t.user_id = ?
          `,
          args: [id, user.id]
        });
        if (checkRubric.rows.length === 0) {
          return sendError(res, 403, "Teacher unauthorized to modify rubric score outside their school scope");
        }
      }
      if (req.method === "DELETE") {
        await db.execute({
          sql: `DELETE FROM rubric_scores WHERE id = ?`,
          args: [id]
        });
        return sendJson(res, 200, { success: true });
      }
      const numScore = validateScore(score);
      if (numScore === null) {
        return sendError(res, 400, "Invalid score. Must be integer between 1 and 4.");
      }
      await db.execute({
        sql: `UPDATE rubric_scores SET score = ?, feedback = ? WHERE id = ?`,
        args: [numScore, feedback || null, id]
      });
      return sendJson(res, 200, { success: true });
    } catch (err) {
      return sendError(res, 500, err.message);
    }
  }
  return sendError(res, 405, "Method not allowed");
}

// server-routes/teacher/groups.ts
async function handler29(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const user = await getManagementUser(req);
  if (!user) return res.status(401).json({ error: "Oturum gerekli." });
  if (user.role !== "TEACHER") return res.status(403).json({ error: "\xD6\u011Fretmen rol\xFC gerekli." });
  const gv = await demoVisibilityClause("g");
  const sv = await demoVisibilityClause("st");
  const schoolVisible = await demoVisibilityClause("s");
  const result = await db.execute({ sql: `SELECT g.id,g.name,g.school_id,g.grade_level,s.name AS school_name,(SELECT COUNT(*) FROM students st WHERE st.group_id=g.id AND ${sv}) AS student_count FROM project_groups g JOIN teachers t ON t.id=g.teacher_id JOIN schools s ON s.id=g.school_id WHERE t.user_id=? AND ${gv} AND ${schoolVisible}`, args: [user.id] });
  return res.status(200).json({ groups: result.rows });
}

// server-routes/teacher/students.ts
async function handler30(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const user = await getManagementUser(req);
  if (!user) return res.status(401).json({ error: "Oturum gerekli." });
  if (user.role !== "TEACHER") return res.status(403).json({ error: "\xD6\u011Fretmen rol\xFC gerekli." });
  const sv = await demoVisibilityClause("st");
  const gv = await demoVisibilityClause("g");
  const schoolVisible = await demoVisibilityClause("s");
  const result = await db.execute({ sql: `SELECT st.id,st.display_name,st.grade_level,st.group_id,pm.participant_code FROM students st JOIN project_groups g ON g.id=st.group_id JOIN schools s ON s.id=g.school_id JOIN teachers t ON t.id=g.teacher_id LEFT JOIN student_participant_map pm ON pm.student_id=st.id WHERE t.user_id=? AND ${sv} AND ${gv} AND ${schoolVisible} ORDER BY st.display_name`, args: [user.id] });
  return res.status(200).json({ students: result.rows });
}

// src/server/api-handler.ts
var routes = {
  "/health": handler,
  "/demo-status": handler2,
  "/auth/login": handler3,
  "/auth/logout": handler4,
  "/auth/me": handler5,
  "/auth/session": handler6,
  "/activities/catalog": handler7,
  "/activities/plans": handler8,
  "/admin/activities": handler9,
  "/admin/demo-audit": handler10,
  "/admin/demo-data": handler11,
  "/admin/demo-seed": handler12,
  "/admin/export-data": handler13,
  "/admin/export": handler14,
  "/admin/groups": handler15,
  "/admin/schools": handler16,
  "/admin/users": handler17,
  "/research/context": handler18,
  "/research/dimensions": handler19,
  "/research/instructor-observations": handler20,
  "/research/map-points": handler21,
  "/research/measurements": handler22,
  "/research/observations": handler23,
  "/research/participants": handler24,
  "/research/predictions": handler25,
  "/research/questions": handler26,
  "/research/reflections": handler27,
  "/research/rubrics": handler28,
  "/teacher/groups": handler29,
  "/teacher/students": handler30
};
function normalizePath(req) {
  const routedPath = req.query?.__route;
  if (typeof routedPath === "string" && routedPath.trim()) {
    const cleanedRoute = routedPath.replace(/^\/+/, "").replace(/\/+$/, "");
    return cleanedRoute ? "/" + cleanedRoute : "/";
  }
  const rawUrl = req.url || "/";
  const pathname = rawUrl.split("?")[0] || "/";
  const cleaned = pathname.replace(/^\/api\/?/, "/").replace(/\/+$/, "");
  return cleaned === "" ? "/" : cleaned;
}
async function handler31(req, res) {
  const path2 = normalizePath(req);
  const target = routes[path2];
  if (!target) {
    return res.status(404).json({ error: "API route not found", path: path2 });
  }
  return target(req, res);
}
export {
  handler31 as default
};
