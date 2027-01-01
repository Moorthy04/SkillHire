import { lazy, Suspense } from "react";
import { createBrowserRouter, Outlet } from "react-router";

import { AdaptiveLayout, AppLayout, PublicLayout, RequireAuth } from "@/components/layout/Layouts";
import { AuthSkeleton, ShellSkeleton } from "@/components/ui";
import * as Admin from "@/skeletons/admin";
import * as Candidate from "@/skeletons/candidate";
import * as Hr from "@/skeletons/hr";
import * as Jobs from "@/skeletons/jobs";
import { LandingSkeleton, NotFoundSkeleton } from "@/skeletons/public";
import * as Shared from "@/skeletons/shared";

/*
 * Every page names the placeholder drawn in its shape. It shows while the page's code loads, and the route keeps
 * it in `handle` so a shell that loads first (the signed-in window, the job pages) can draw it too. The pages
 * draw the same placeholder while their data loads, so the wait is one shape from the first frame to the last.
 */
function page(loader, Shape) {
  const Component = lazy(loader);
  return (
    <Suspense fallback={<Shape />}>
      <Component />
    </Suspense>
  );
}

const route = (path, loader, Shape) => ({ path, element: page(loader, Shape), handle: { skeleton: Shape } });

const auth = (path, loader, variant) => ({ path, element: page(loader, () => <AuthSkeleton variant={variant} />) });

function guarded(roles, element, fallback) {
  return (
    <RequireAuth roles={roles} fallback={fallback}>
      {element}
    </RequireAuth>
  );
}

const app = (roles) => guarded(roles, <AppLayout />, <ShellSkeleton />);

/* Full-window pages (tests, live rooms) have no shell: their placeholder is the whole window, signed in or not. */
const bare = (roles, path, loader, Shape) => ({ path, element: guarded(roles, page(loader, Shape), <Shape />) });

export const router = createBrowserRouter([
  { element: <PublicLayout />, children: [route("/", () => import("@/pages/public/Landing"), LandingSkeleton)] },
  auth("/login", () => import("@/pages/public/Login"), "login"),
  auth("/register", () => import("@/pages/public/Register"), "register"),
  auth("/verify-email", () => import("@/pages/public/VerifyEmail"), "verify"),
  auth("/forgot-password", () => import("@/pages/public/ForgotPassword"), "forgot"),
  auth("/reset-password", () => import("@/pages/public/ResetPassword"), "reset"),
  {
    element: <AdaptiveLayout />,
    children: [
      route("/jobs", () => import("@/pages/public/Jobs"), Jobs.JobsSkeleton),
      route("/jobs/:slug", () => import("@/pages/public/JobDetail"), Jobs.JobDetailSkeleton),
    ],
  },
  {
    element: app(["candidate"]),
    children: [
      route("/home", () => import("@/pages/candidate/Home"), Candidate.HomeSkeleton),
      route("/jobs/:slug/apply", () => import("@/pages/candidate/Apply"), Candidate.ApplySkeleton),
      route("/applications", () => import("@/pages/candidate/Applications"), Candidate.ApplicationsSkeleton),
      route("/applications/:id", () => import("@/pages/candidate/ApplicationDetail"), Candidate.ApplicationSkeleton),
      route("/saved", () => import("@/pages/candidate/Saved"), Candidate.SavedSkeleton),
      route("/offers", () => import("@/pages/candidate/Offers"), Candidate.OffersSkeleton),
      route("/offers/:id", () => import("@/pages/candidate/OfferDetail"), Candidate.OfferSkeleton),
      route("/profile", () => import("@/pages/candidate/Profile"), Candidate.ProfileSkeleton),
    ],
  },
  bare(["candidate"], "/test/:applicationId/:roundId", () => import("@/pages/candidate/TakeTest"), Candidate.PreCheckSkeleton),
  bare(["candidate"], "/session/:id", () => import("@/pages/candidate/LiveRoom"), Candidate.LobbySkeleton),
  {
    element: app(["hr"]),
    children: [
      route("/hr", () => import("@/pages/hr/Dashboard"), Hr.DashboardSkeleton),
      route("/hr/jobs", () => import("@/pages/hr/Jobs"), Hr.JobsSkeleton),
      route("/hr/jobs/new", () => import("@/pages/hr/JobEditor"), Hr.JobEditorSkeleton),
      route("/hr/jobs/:id", () => import("@/pages/hr/JobPipeline"), Hr.JobPipelineSkeleton),
      route("/hr/jobs/:id/pipeline", () => import("@/pages/hr/JobPipeline"), Hr.JobPipelineSkeleton),
      route("/hr/jobs/:id/edit", () => import("@/pages/hr/JobEditor"), Hr.JobEditorSkeleton),
      route("/hr/rounds/:id", () => import("@/pages/hr/RoundEditor"), Hr.RoundEditorSkeleton),
      route("/hr/rounds/:id/results", () => import("@/pages/hr/RoundResults"), Hr.RoundResultsSkeleton),
      route("/hr/candidates", () => import("@/pages/hr/Candidates"), Hr.CandidatesSkeleton),
      route("/hr/applications/:id", () => import("@/pages/hr/ApplicationReview"), Hr.ApplicationReviewSkeleton),
      route("/hr/sessions", () => import("@/pages/hr/Sessions"), Hr.SessionsSkeleton),
      route("/hr/offers", () => import("@/pages/hr/Offers"), Hr.OffersSkeleton),
      route("/hr/offers/templates", () => import("@/pages/hr/OfferTemplates"), Hr.OfferTemplatesSkeleton),
      route("/hr/team", () => import("@/pages/hr/Team"), Hr.TeamSkeleton),
      route("/hr/settings", () => import("@/pages/hr/CompanySettings"), Hr.CompanySettingsSkeleton),
      route("/hr/profile", () => import("@/pages/hr/Profile"), Hr.ProfileSkeleton),
    ],
  },
  bare(["hr"], "/hr/sessions/:id/room", () => import("@/pages/hr/SessionRoom"), Hr.SessionRoomSkeleton),
  {
    element: app(["super_admin"]),
    children: [
      route("/admin", () => import("@/pages/admin/Overview"), Admin.OverviewSkeleton),
      route("/admin/companies", () => import("@/pages/admin/Companies"), Admin.CompaniesSkeleton),
      route("/admin/users", () => import("@/pages/admin/Users"), Admin.UsersSkeleton),
      route("/admin/jobs", () => import("@/pages/admin/Jobs"), Admin.JobsSkeleton),
      route("/admin/activity", () => import("@/pages/admin/Activity"), Admin.ActivitySkeleton),
    ],
  },
  {
    element: app(),
    children: [
      route("/notifications", () => import("@/pages/shared/Notifications"), Shared.NotificationsSkeleton),
      route("/account", () => import("@/pages/shared/Account"), Shared.AccountSkeleton),
    ],
  },
  {
    element: (
      <PublicLayout>
        <Outlet />
      </PublicLayout>
    ),
    children: [route("*", () => import("@/pages/public/NotFound"), NotFoundSkeleton)],
  },
]);
