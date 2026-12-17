import type { VercelRequest, VercelResponse } from '@vercel/node';

// Yardımcı modüllerin (api/lib/...) yapısı korunur:
// import { jsonError, jsonOk } from './lib/http.js';

type RouteHandler = (req: VercelRequest, res: VercelResponse) => Promise<unknown> | unknown;

function normalizeApiPath(req: VercelRequest): string {
  const rawUrl = req.url || '/';
  const pathname = rawUrl.split('?')[0] || '/';
  // Hem /api/auth/login hem de rewrite sonrası gelen yolu temizler
  const cleaned = pathname.replace(/^\/api\/?/, '/').replace(/\/+$/, '');
  return cleaned === '' ? '/' : cleaned;
}

const routes: Record<string, RouteHandler> = {
  '/health': async (req, res) => {
    return res.status(200).json({ ok: true, route: '/health' });
  },
  '/demo-status': async (req, res) => {
    return res.status(200).json({ ok: true, route: '/demo-status' });
  },

  // activities
  '/activities/catalog': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /activities/catalog' }),
  '/activities/plans': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /activities/plans' }),

  // admin
  '/admin/activities': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /admin/activities' }),
  '/admin/demo-audit': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /admin/demo-audit' }),
  '/admin/demo-data': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /admin/demo-data' }),
  '/admin/demo-seed': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /admin/demo-seed' }),
  '/admin/export-data': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /admin/export-data' }),
  '/admin/export': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /admin/export' }),
  '/admin/groups': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /admin/groups' }),
  '/admin/schools': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /admin/schools' }),
  '/admin/users': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /admin/users' }),

  // auth
  '/auth/login': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /auth/login' }),
  '/auth/logout': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /auth/logout' }),
  '/auth/me': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /auth/me' }),
  '/auth/session': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /auth/session' }),

  // research
  '/research/context': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /research/context' }),
  '/research/dimensions': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /research/dimensions' }),
  '/research/instructor-observations': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /research/instructor-observations' }),
  '/research/map-points': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /research/map-points' }),
  '/research/measurements': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /research/measurements' }),
  '/research/observations': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /research/observations' }),
  '/research/participants': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /research/participants' }),
  '/research/predictions': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /research/predictions' }),
  '/research/questions': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /research/questions' }),
  '/research/reflections': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /research/reflections' }),
  '/research/rubrics': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /research/rubrics' }),

  // teacher
  '/teacher/groups': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /teacher/groups' }),
  '/teacher/students': async (req, res) => res.status(501).json({ error: 'Not migrated yet: /teacher/students' }),
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const path = normalizeApiPath(req);
  const routeHandler = routes[path];

  if (!routeHandler) {
    return res.status(404).json({ error: 'API route not found', path });
  }

  try {
    return await routeHandler(req, res);
  } catch (error) {
    console.error(`API error on ${path}:`, error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}