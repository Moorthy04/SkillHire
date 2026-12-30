import { lazy, Suspense } from "react";
import { createBrowserRouter, Outlet } from "react-router";

import { AdaptiveLayout, AppLayout, PublicLayout, RequireAuth } from "@/components/layout/Layouts";
import { PageSpinner } from "@/components/ui";

function page(loader) {
  const Component = lazy(loader);
  return (
    <Suspense fallback={<PageSpinner />}>
      <Component />
    </Suspense>
  );
}

function guarded(roles, element) {
  return <RequireAuth roles={roles}>{element}</RequireAuth>;
}

const app = (roles) => guarded(roles, <AppLayout />);
const bare = (roles, element) => guarded(roles, element);

export const router = createBrowserRouter([
  { element: <PublicLayout />, children: [{ path: "/", element: page(() => import("@/pages/public/Landing")) }] },
  { path: "/login", element: page(() => import("@/pages/public/Login")) },
  { path: "/register", element: page(() => import("@/pages/public/Register")) },
  { path: "/verify-email", element: page(() => import("@/pages/public/VerifyEmail")) },
  { path: "/forgot-password", element: page(() => import("@/pages/public/ForgotPassword")) },
  { path: "/reset-password", element: page(() => import("@/pages/public/ResetPassword")) },
  {
    element: <AdaptiveLayout />,
    children: [
      { path: "/jobs", element: page(() => import("@/pages/public/Jobs")) },
      { path: "/jobs/:slug", element: page(() => import("@/pages/public/JobDetail")) },
    ],
  },
  {
    element: app(["candidate"]),
    children: [
      { path: "/home", element: page(() => import("@/pages/candidate/Home")) },
      { path: "/jobs/:slug/apply", element: page(() => import("@/pages/candidate/Apply")) },
      { path: "/applications", element: page(() => import("@/pages/candidate/Applications")) },
      { path: "/applications/:id", element: page(() => import("@/pages/candidate/ApplicationDetail")) },
      { path: "/saved", element: page(() => import("@/pages/candidate/Saved")) },
      { path: "/offers", element: page(() => import("@/pages/candidate/Offers")) },
      { path: "/offers/:id", element: page(() => import("@/pages/candidate/OfferDetail")) },
      { path: "/profile", element: page(() => import("@/pages/candidate/Profile")) },
    ],
  },
  {
    path: "/test/:applicationId/:roundId",
    element: bare(
      ["candidate"],
      page(() => import("@/pages/candidate/TakeTest")),
    ),
  },
  {
    path: "/session/:id",
    element: bare(
      ["candidate"],
      page(() => import("@/pages/candidate/LiveRoom")),
    ),
  },
  {
    element: app(["hr"]),
    children: [
      { path: "/hr", element: page(() => import("@/pages/hr/Dashboard")) },
      { path: "/hr/jobs", element: page(() => import("@/pages/hr/Jobs")) },
      { path: "/hr/jobs/new", element: page(() => import("@/pages/hr/JobEditor")) },
      { path: "/hr/jobs/:id", element: page(() => import("@/pages/hr/JobPipeline")) },
      { path: "/hr/jobs/:id/pipeline", element: page(() => import("@/pages/hr/JobPipeline")) },
      { path: "/hr/jobs/:id/edit", element: page(() => import("@/pages/hr/JobEditor")) },
      { path: "/hr/rounds/:id", element: page(() => import("@/pages/hr/RoundEditor")) },
      { path: "/hr/rounds/:id/results", element: page(() => import("@/pages/hr/RoundResults")) },
      { path: "/hr/candidates", element: page(() => import("@/pages/hr/Candidates")) },
      { path: "/hr/applications/:id", element: page(() => import("@/pages/hr/ApplicationReview")) },
      { path: "/hr/sessions", element: page(() => import("@/pages/hr/Sessions")) },
      { path: "/hr/offers", element: page(() => import("@/pages/hr/Offers")) },
      { path: "/hr/offers/templates", element: page(() => import("@/pages/hr/OfferTemplates")) },
      { path: "/hr/team", element: page(() => import("@/pages/hr/Team")) },
      { path: "/hr/settings", element: page(() => import("@/pages/hr/CompanySettings")) },
      { path: "/hr/profile", element: page(() => import("@/pages/hr/Profile")) },
    ],
  },
  {
    path: "/hr/sessions/:id/room",
    element: bare(
      ["hr"],
      page(() => import("@/pages/hr/SessionRoom")),
    ),
  },
  {
    element: app(["super_admin"]),
    children: [
      { path: "/admin", element: page(() => import("@/pages/admin/Overview")) },
      { path: "/admin/companies", element: page(() => import("@/pages/admin/Companies")) },
      { path: "/admin/users", element: page(() => import("@/pages/admin/Users")) },
      { path: "/admin/jobs", element: page(() => import("@/pages/admin/Jobs")) },
    ],
  },
  {
    element: app(),
    children: [
      { path: "/notifications", element: page(() => import("@/pages/shared/Notifications")) },
      { path: "/account", element: page(() => import("@/pages/shared/Account")) },
    ],
  },
  {
    element: (
      <PublicLayout>
        <Outlet />
      </PublicLayout>
    ),
    children: [{ path: "*", element: page(() => import("@/pages/public/NotFound")) }],
  },
]);
