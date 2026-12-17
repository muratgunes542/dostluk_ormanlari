import type { VercelRequest, VercelResponse } from '@vercel/node';

// Eski dosyaların hiç değişmeden import edilmesi:
import health from '../server-routes/health';
import demoStatus from '../server-routes/demo-status';

// auth
import authLogin from '../server-routes/auth/login';
import authLogout from '../server-routes/auth/logout';
import authMe from '../server-routes/auth/me';
import authSession from '../server-routes/auth/session';

// activities
import activitiesCatalog from '../server-routes/activities/catalog';
import activitiesPlans from '../server-routes/activities/plans';

// admin
import adminActivities from '../server-routes/admin/activities';
import adminDemoAudit from '../server-routes/admin/demo-audit';
import adminDemoData from '../server-routes/admin/demo-data';
import adminDemoSeed from '../server-routes/admin/demo-seed';
import adminExportData from '../server-routes/admin/export-data';
import adminExport from '../server-routes/admin/export';
import adminGroups from '../server-routes/admin/groups';
import adminSchools from '../server-routes/admin/schools';
import adminUsers from '../server-routes/admin/users';

// research
import researchContext from '../server-routes/research/context';
import researchDimensions from '../server-routes/research/dimensions';
import researchInstructorObservations from '../server-routes/research/instructor-observations';
import researchMapPoints from '../server-routes/research/map-points';
import researchMeasurements from '../server-routes/research/measurements';
import researchObservations from '../server-routes/research/observations';
import researchParticipants from '../server-routes/research/participants';
import researchPredictions from '../server-routes/research/predictions';
import researchQuestions from '../server-routes/research/questions';
import researchReflections from '../server-routes/research/reflections';
import researchRubrics from '../server-routes/research/rubrics';

// teacher
import teacherGroups from '../server-routes/teacher/groups';
import teacherStudents from '../server-routes/teacher/students';

type RouteHandler = (req: VercelRequest, res: VercelResponse) => Promise<unknown> | unknown;

const routes: Record<string, RouteHandler> = {
  '/health': health,
  '/demo-status': demoStatus,

  '/auth/login': authLogin,
  '/auth/logout': authLogout,
  '/auth/me': authMe,
  '/auth/session': authSession,

  '/activities/catalog': activitiesCatalog,
  '/activities/plans': activitiesPlans,

  '/admin/activities': adminActivities,
  '/admin/demo-audit': adminDemoAudit,
  '/admin/demo-data': adminDemoData,
  '/admin/demo-seed': adminDemoSeed,
  '/admin/export-data': adminExportData,
  '/admin/export': adminExport,
  '/admin/groups': adminGroups,
  '/admin/schools': adminSchools,
  '/admin/users': adminUsers,

  '/research/context': researchContext,
  '/research/dimensions': researchDimensions,
  '/research/instructor-observations': researchInstructorObservations,
  '/research/map-points': researchMapPoints,
  '/research/measurements': researchMeasurements,
  '/research/observations': researchObservations,
  '/research/participants': researchParticipants,
  '/research/predictions': researchPredictions,
  '/research/questions': researchQuestions,
  '/research/reflections': researchReflections,
  '/research/rubrics': researchRubrics,

  '/teacher/groups': teacherGroups,
  '/teacher/students': teacherStudents,
};

function normalizeApiPath(req: VercelRequest): string {
  const rawUrl = req.url || '/';
  const pathname = rawUrl.split('?')[0] || '/';
  // Hem /api/auth/login hem de rewrite sonrası gelen yolu temizler
  const cleaned = pathname.replace(/^\/api\/?/, '/').replace(/\/+$/, '');
  return cleaned === '' ? '/' : cleaned;
}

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