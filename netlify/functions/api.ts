import type { Handler as ApiHandler } from "netlify/functions";

import demoStatus from "../../api/demo-status";
import health from "../../api/health";

import activitiesCatalog from "../../api/activities/catalog";
import activitiesPlans from "../../api/activities/plans";

import adminActivities from "../../api/admin/activities";
import adminDemoAudit from "../../api/admin/demo-audit";
import adminDemoData from "../../api/admin/demo-data";
import adminDemoSeed from "../../api/admin/demo-seed";
import adminExport from "../../api/admin/export";
import adminExportData from "../../api/admin/export-data";
import adminGroups from "../../api/admin/groups";
import adminSchools from "../../api/admin/schools";
import adminUsers from "../../api/admin/users";

import authLogin from "../../api/auth/login";
import authLogout from "../../api/auth/logout";
import authMe from "../../api/auth/me";
import authSession from "../../api/auth/session";

import researchContext from "../../api/research/context";
import researchDimensions from "../../api/research/dimensions";
import researchInstructorObservations from "../../api/research/instructor-observations";
import researchMapPoints from "../../api/research/map-points";
import researchMeasurements from "../../api/research/measurements";
import researchObservations from "../../api/research/observations";
import researchParticipants from "../../api/research/participants";
import researchPredictions from "../../api/research/predictions";
import researchQuestions from "../../api/research/questions";
import researchReflections from "../../api/research/reflections";
import researchRubrics from "../../api/research/rubrics";

import teacherGroups from "../../api/teacher/groups";
import teacherStudents from "../../api/teacher/students";

const routes: Record<string, ApiHandler> = {
  "/demo-status": demoStatus,
  "/health": health,

  "/activities/catalog": activitiesCatalog,
  "/activities/plans": activitiesPlans,

  "/admin/activities": adminActivities,
  "/admin/demo-audit": adminDemoAudit,
  "/admin/demo-data": adminDemoData,
  "/admin/demo-seed": adminDemoSeed,
  "/admin/export": adminExport,
  "/admin/export-data": adminExportData,
  "/admin/groups": adminGroups,
  "/admin/schools": adminSchools,
  "/admin/users": adminUsers,

  "/auth/login": authLogin,
  "/auth/logout": authLogout,
  "/auth/me": authMe,
  "/auth/session": authSession,

  "/research/context": researchContext,
  "/research/dimensions": researchDimensions,
  "/research/instructor-observations": researchInstructorObservations,
  "/research/map-points": researchMapPoints,
  "/research/measurements": researchMeasurements,
  "/research/observations": researchObservations,
  "/research/participants": researchParticipants,
  "/research/predictions": researchPredictions,
  "/research/questions": researchQuestions,
  "/research/reflections": researchReflections,
  "/research/rubrics": researchRubrics,

  "/teacher/groups": teacherGroups,
  "/teacher/students": teacherStudents,
};

function createQuery(searchParams: URLSearchParams) {
  const query: Record<string, string | string[]> = {};

  for (const [key, value] of searchParams.entries()) {
    const existing = query[key];

    if (existing === undefined) {
      query[key] = value;
    } else if (Array.isArray(existing)) {
      existing.push(value);
    } else {
      query[key] = [existing, value];
    }
  }

  return query;
}

export const handler: ApiHandler = async (event) => {
  const url = new URL(event.rawUrl);
  let pathname = url.pathname;

  const functionPrefix = "/.netlify/functions/api";

  if (pathname.startsWith(functionPrefix)) {
    pathname = pathname.slice(functionPrefix.length) || "/";
  } else if (pathname === "/api") {
    pathname = "/";
  } else if (pathname.startsWith("/api/")) {
    pathname = pathname.slice(4);
  }

  const apiHandler = routes[pathname];

  if (!apiHandler) {
    return {
      statusCode: 404,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ error: "API endpoint bulunamadı." }),
    };
  }

  let body: unknown = undefined;

  if (!["GET", "HEAD"].includes(event.httpMethod.toUpperCase())) {
    const rawBody = event.body || "";

    if (rawBody) {
      try {
        body = JSON.parse(rawBody);
      } catch {
        body = rawBody;
      }
    }
  }

  const req: any = {
    method: event.httpMethod,
    headers: event.headers || {},
    body,
    query: createQuery(url.searchParams),
    url: event.rawUrl,
    originalUrl: event.rawUrl,
  };

  let statusCode = 200;
  let responseBody: string | null = null;
  let responseFinished = false;
  const responseHeaders = new Headers();

  const res: any = {
    statusCode: 200,

    status(code: number) {
      statusCode = code;
      this.statusCode = code;
      return this;
    },

    setHeader(name: string, value: string | number | readonly string[]) {
      if (Array.isArray(value)) {
        for (const item of value) {
          responseHeaders.append(name, String(item));
        }
      } else {
        responseHeaders.set(name, String(value));
      }
      return this;
    },

    getHeader(name: string) {
      return responseHeaders.get(name);
    },

    json(data: unknown) {
      responseHeaders.set(
        "Content-Type",
        "application/json; charset=utf-8"
      );
      responseBody = JSON.stringify(data);
      responseFinished = true;
      return this;
    },

    send(data: unknown) {
      if (typeof data === "string") {
        responseBody = data;
      } else {
        responseHeaders.set(
          "Content-Type",
          "application/json; charset=utf-8"
        );
        responseBody = JSON.stringify(data);
      }
      responseFinished = true;
      return this;
    },

    end(data?: string) {
      responseBody = data ?? null;
      responseFinished = true;
      return this;
    },
  };

  try {
    await apiHandler(req, res);

    if (!responseFinished && res.statusCode) {
      statusCode = res.statusCode;
    }

    return {
      statusCode,
      headers: Object.fromEntries(responseHeaders.entries()),
      body: responseBody ?? "",
    };
  } catch (error) {
    console.error("[NETLIFY_API_ERROR]", pathname, error);

    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        error: "Sunucu tarafında beklenmeyen bir hata oluştu.",
      }),
    };
  }
};
