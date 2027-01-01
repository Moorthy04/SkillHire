import clsx from "clsx";
import {
  BadgeCheck,
  Bookmark,
  Briefcase,
  Building2,
  CalendarClock,
  FileSignature,
  History,
  Home,
  LayoutGrid,
  LogOut,
  Menu as MenuIcon,
  Search,
  Settings,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { toast } from "sonner";

import { Avatar, ButtonLink, Menu, ShellSkeleton, Skeleton } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { HOME, useAuth } from "@/lib/auth";

import { Logo } from "./Logo";
import { LiveNotices, NotificationBell } from "./Notifications";
import { ThemeToggle } from "./ThemeToggle";
import { TintButton } from "./TintButton";

const NAV = {
  candidate: [
    { to: "/home", label: "Home", icon: <Home />, end: true },
    { to: "/jobs", label: "Find jobs", icon: <Search /> },
    { to: "/applications", label: "Applications", icon: <Briefcase /> },
    { to: "/saved", label: "Saved", icon: <Bookmark /> },
    { to: "/offers", label: "Offers", icon: <FileSignature /> },
    { to: "/profile", label: "Profile", icon: <UserRound /> },
  ],
  hr: [
    { to: "/hr", label: "Dashboard", icon: <LayoutGrid />, end: true },
    { to: "/hr/jobs", label: "Jobs", icon: <Briefcase /> },
    { to: "/hr/candidates", label: "Candidates", icon: <Users /> },
    { to: "/hr/sessions", label: "Live sessions", icon: <CalendarClock /> },
    { to: "/hr/offers", label: "Offers", icon: <FileSignature /> },
    { to: "/hr/team", label: "Team", icon: <UserRound /> },
    { to: "/hr/settings", label: "Company", icon: <Building2 /> },
  ],
  super_admin: [
    { to: "/admin", label: "Overview", icon: <LayoutGrid />, end: true },
    { to: "/admin/companies", label: "Companies", icon: <Building2 /> },
    { to: "/admin/users", label: "Users", icon: <Users /> },
    { to: "/admin/jobs", label: "Jobs", icon: <Briefcase /> },
    { to: "/admin/activity", label: "Activity", icon: <History /> },
  ],
};

const PROFILE = { candidate: "/profile", hr: "/hr/profile" };

const ROLE_LABEL = {
  candidate: "Candidate",
  hr: "Recruiter",
  super_admin: "Super Admin",
};
const MEMBER_LABEL = { owner: "Owner", recruiter: "Recruiter", interviewer: "Interviewer" };
const roleLabel = (user) =>
  (user.role === "hr" && MEMBER_LABEL[user.company?.member_role]) || ROLE_LABEL[user.role];

export function RequireAuth({ roles, children, fallback = <ShellSkeleton /> }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return fallback;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={HOME[user.role]} replace />;
  return <>{children}</>;
}

function SideNav({ user, onNavigate }) {
  return (
    <nav className="flex flex-col gap-0.5">
      {NAV[user.role].map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onNavigate}
          className={({ isActive }) =>
            clsx(
              "group flex h-10 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors [&_svg]:size-[18px]",
              isActive ? "bg-surface text-ink shadow-card dark:bg-elevated" : "text-ink-2 hover:bg-fill hover:text-ink",
            )
          }
        >
          {({ isActive }) => (
            <>
              <span
                className={clsx("transition-colors", isActive ? "text-accent" : "text-ink-3 group-hover:text-ink-2")}
              >
                {item.icon}
              </span>
              {item.label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

function UserMenu({ user }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  return (
    <Menu
      trigger={(props) => (
        <button
          type="button"
          {...props}
          className="flex items-center gap-2 rounded-full p-1 pr-1 transition-colors hover:bg-fill sm:pr-3"
        >
          <Avatar name={user.full_name} src={user.avatar} size={32} />
          <span className="hidden text-left sm:block">
            <span className="block text-[13px] font-medium leading-4">{user.first_name}</span>
            <span className="block text-[11px] leading-4 text-ink-2">{roleLabel(user)}</span>
          </span>
        </button>
      )}
      items={[
        ...(PROFILE[user.role]
          ? [{ label: "Your profile", icon: <UserRound />, onClick: () => navigate(PROFILE[user.role]) }]
          : []),
        { label: "Account settings", icon: <Settings />, onClick: () => navigate("/account") },
        "divider",
        {
          label: "Sign out",
          icon: <LogOut />,
          danger: true,
          onClick: () => {
            logout();
            navigate("/");
          },
        },
      ]}
    />
  );
}

function Banners({ user }) {
  const [sending, setSending] = useState(false);
  const banners = [];
  if (!user.is_email_verified) {
    banners.push({
      key: "email",
      tone: "bg-accent-soft text-accent",
      text: (
        <>
          Confirm your email to unlock everything. We sent a link to <b>{user.email}</b>.
        </>
      ),
      action: (
        <button
          type="button"
          disabled={sending}
          className="font-semibold underline-offset-4 hover:underline"
          onClick={async () => {
            setSending(true);
            try {
              const res = await api.post("/auth/resend-verification/");
              toast.success(res.detail);
            } catch (e) {
              toast.error(errorMessage(e));
            } finally {
              setSending(false);
            }
          }}
        >
          Resend link
        </button>
      ),
    });
  }
  const org = user.company;
  if (org && org.status !== "verified") {
    const settings = "/hr/settings";
    banners.push({
      key: "org",
      tone: org.status === "rejected" ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning",
      text:
        org.status === "rejected" ? (
          <>
            <b>{org.name}</b> couldn't be verified. Update your details to resubmit.
          </>
        ) : (
          <>
            <b>{org.name}</b> is being verified by SkillHire. You can set things up meanwhile; publishing unlocks once
            it's approved.
          </>
        ),
      action: (
        <Link to={settings} className="font-semibold underline-offset-4 hover:underline">
          Review details
        </Link>
      ),
    });
  }
  if (!banners.length) return null;
  return (
    <div className="space-y-2 px-4 pt-4 sm:px-8">
      {banners.map((b) => (
        <div
          key={b.key}
          className={clsx(
            "flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-[14px]",
            b.tone,
          )}
        >
          <span className="flex items-center gap-2">
            <BadgeCheck className="size-4 shrink-0" />
            <span>{b.text}</span>
          </span>
          {b.action}
        </div>
      ))}
    </div>
  );
}

function useScrolled() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return scrolled;
}

export function AppLayout({ children }) {
  const { user } = useAuth();
  const [drawer, setDrawer] = useState(false);
  const location = useLocation();
  const scrolled = useScrolled();
  useEffect(() => setDrawer(false), [location.pathname]);
  if (!user) return <ShellSkeleton />;

  return (
    <div className="min-h-dvh lg:pl-[16.5rem]">
      {/* The colour wash the glass sits on. */}
      <div aria-hidden className="ambient pointer-events-none fixed inset-0 -z-10" />

      {/* A floating pane of glass, inset from the window's edges like a macOS sidebar. */}
      <aside className="glass-panel fixed top-3 bottom-3 left-3 z-30 hidden w-60 flex-col rounded-[28px] px-3 py-5 lg:flex">
        <Logo to={HOME[user.role]} size={40} className="mb-9 ml-2 self-start" />
        <SideNav user={user} />
      </aside>

      <AnimatePresence>
        {drawer && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              className="absolute inset-0 bg-black/30 backdrop-blur-[2px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawer(false)}
            />
            <motion.aside
              initial={{ x: "-105%" }}
              animate={{ x: 0 }}
              exit={{ x: "-105%" }}
              transition={{ type: "spring", bounce: 0, duration: 0.4 }}
              className="material absolute top-2 bottom-2 left-2 flex w-72 flex-col rounded-[28px] px-3 py-5"
            >
              <div className="mb-8 flex items-center justify-between px-2">
                <Logo to={HOME[user.role]} size={34} />
                <button
                  type="button"
                  onClick={() => setDrawer(false)}
                  className="grid size-9 place-items-center rounded-full bg-fill"
                  aria-label="Close menu"
                >
                  <X className="size-4" />
                </button>
              </div>
              <SideNav user={user} onNavigate={() => setDrawer(false)} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <header
        className={clsx(
          "sticky top-0 z-20 flex h-16 items-center gap-3 px-4 transition-[background-color,box-shadow,backdrop-filter] duration-300 sm:px-8",
          scrolled ? "glass shadow-[0_1px_0_var(--hairline)]" : "bg-canvas/0",
        )}
      >
        <button
          type="button"
          onClick={() => setDrawer(true)}
          className="grid size-10 place-items-center rounded-full hover:bg-fill lg:hidden"
          aria-label="Open menu"
        >
          <MenuIcon className="size-5" />
        </button>
        <Logo to={HOME[user.role]} size={32} className="lg:hidden" />
        <div className="ml-auto flex items-center gap-1">
          <ThemeToggle />
          <NotificationBell />
          <UserMenu user={user} />
        </div>
      </header>
      <Banners user={user} />
      <main className="mx-auto w-full max-w-[1240px] px-4 pt-3 pb-12 sm:px-8 sm:pt-5 sm:pb-16">
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.25, 0.1, 0.25, 1] }}
        >
          {children ?? <Outlet />}
        </motion.div>
      </main>
      <LiveNotices />
      <TintButton />
    </div>
  );
}

const PUBLIC_LINKS = [
  { href: "/jobs", label: "Jobs", route: true },
  { href: "/#companies", label: "For companies" },
  { href: "/#candidates", label: "For job seekers" },
  { href: "/#how", label: "How it works" },
  { href: "/#fair", label: "Fair proctoring" },
];

function OpenRoles() {
  const { data, isPending } = useQuery({ queryKey: ["public-stats"], queryFn: () => api.get("/stats/"), staleTime: 60_000 });
  // Hold the chip's place while the count loads, so the links beside it don't slide when it lands.
  if (isPending) return <Skeleton className="h-3.5 w-[164px] shrink-0 !rounded-full" />;
  if (!data?.open_jobs) return null;
  return (
    <Link to="/jobs" className="group flex items-center gap-2 text-ink">
      <span className="relative flex size-2">
        <span className="absolute inset-0 animate-ping rounded-full bg-[#30d158] opacity-60" />
        <span className="relative size-2 rounded-full bg-[#30d158]" />
      </span>
      <span className="underline-offset-4 group-hover:underline">
        {data.open_jobs} open {data.open_jobs === 1 ? "role" : "roles"} right now
      </span>
    </Link>
  );
}

/*
 * Basecamp-style masthead: the glass icon alone in the middle (its name slides out on hover),
 * the two account actions either side, and the site links on their own row underneath.
 */
function PublicNav() {
  const { user } = useAuth();
  const scrolled = useScrolled();
  const link = "whitespace-nowrap text-ink-2 transition-colors hover:text-ink";
  return (
    <>
      <header
        className={clsx(
          "sticky top-0 z-40 transition-[background-color,box-shadow] duration-300",
          scrolled ? "glass shadow-[0_1px_0_var(--hairline)]" : "bg-canvas",
        )}
      >
        <div className="mx-auto flex h-[84px] max-w-[1200px] items-center justify-between gap-3 px-5 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:gap-4">
          <div className="flex items-center max-sm:hidden">
            {!user && (
              <ButtonLink to="/login" variant="secondary" size="sm" className="max-sm:!hidden">
                Sign in
              </ButtonLink>
            )}
          </div>
          <Logo reveal size={56} className="justify-self-center" />
          <div className="flex items-center justify-end gap-1.5">
            <ThemeToggle />
            {user ? (
              <ButtonLink to={HOME[user.role]} size="sm">
                <span className="sm:hidden">Dashboard</span>
                <span className="max-sm:hidden">Open dashboard</span>
              </ButtonLink>
            ) : (
              <ButtonLink to="/register" size="sm">
                Get started
              </ButtonLink>
            )}
          </div>
        </div>
      </header>
      <nav aria-label="Site" className="relative z-30">
        <div className="mx-auto flex max-w-[1200px] items-center gap-7 overflow-x-auto px-5 pt-1 pb-3 text-[14px] font-medium [scrollbar-width:none] max-sm:[mask-image:linear-gradient(to_right,black_80%,transparent)] sm:justify-center [&::-webkit-scrollbar]:hidden">
          {PUBLIC_LINKS.map((l) =>
            l.route ? (
              <NavLink key={l.href} to={l.href} className={({ isActive }) => clsx(link, isActive && "!text-ink")}>
                {l.label}
              </NavLink>
            ) : (
              <a key={l.href} href={l.href} className={link}>
                {l.label}
              </a>
            ),
          )}
          <span className="h-4 w-px shrink-0 bg-hairline max-sm:hidden" />
          <OpenRoles />
          {!user && (
            <Link to="/login" className={clsx(link, "sm:hidden")}>
              Sign in
            </Link>
          )}
        </div>
      </nav>
    </>
  );
}

function Footer() {
  const col = "space-y-2.5";
  const a = "block text-ink-2 transition-colors hover:text-ink";
  return (
    <footer className="bg-surface-2 shadow-[0_-1px_0_var(--hairline)]">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-5 pt-14 pb-10 text-[14px] sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div>
          <Logo size={40} tagline />
          <p className="mt-4 max-w-xs text-ink-2">
            Post a role, run every round on one platform, and send the offer. Fair for candidates, clear for hiring
            teams.
          </p>
        </div>
        <div className={col}>
          <div className="text-[13px] font-semibold text-ink">Job seekers</div>
          <Link to="/jobs" className={a}>
            Browse jobs
          </Link>
          <Link to="/register" className={a}>
            Create a profile
          </Link>
          <a href="/#candidates" className={a}>
            How applying works
          </a>
        </div>
        <div className={col}>
          <div className="text-[13px] font-semibold text-ink">Companies</div>
          <Link to="/register?role=hr" className={a}>
            Start hiring
          </Link>
          <a href="/#companies" className={a}>
            Features
          </a>
          <a href="/#fair" className={a}>
            Fair proctoring
          </a>
        </div>
        <div className={col}>
          <div className="text-[13px] font-semibold text-ink">Account</div>
          <Link to="/login" className={a}>
            Sign in
          </Link>
          <Link to="/forgot-password" className={a}>
            Reset password
          </Link>
        </div>
      </div>
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-2 px-5 pb-8 text-[12px] text-ink-3">
        <span>© {new Date().getFullYear()} SkillHire. All rights reserved.</span>
        <span>Made for people who hire on skill.</span>
      </div>
    </footer>
  );
}

export function PublicLayout({ children }) {
  return (
    // Decorative glows bleed past the edges; clip them so phones never scroll sideways.
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <PublicNav />
      <main className="flex-1">{children ?? <Outlet />}</main>
      <Footer />
      <TintButton />
    </div>
  );
}

/** Job pages sit inside the app shell for signed-in users and the marketing shell for visitors. */
export function AdaptiveLayout() {
  const { user, loading } = useAuth();
  if (loading) return <ShellSkeleton />;
  return user ? (
    <AppLayout />
  ) : (
    <PublicLayout>
      <div className="mx-auto max-w-[1120px] px-5 py-10">
        <Outlet />
      </div>
    </PublicLayout>
  );
}

/* Apple-style account screens: the glass icon, a one or two word title and the form. Nothing else. */
export function AuthCard({ title, subtitle, children, wide }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center overflow-x-clip px-5 pt-[9vh] pb-12">
      <div className="absolute top-4 right-4 z-10 sm:top-6 sm:right-6">
        <ThemeToggle />
      </div>
      <TintButton />
      <div
        aria-hidden
        className="pointer-events-none absolute top-0 left-1/2 h-[380px] w-[620px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(94_92_230/0.13),transparent)]"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.85, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", bounce: 0.35, duration: 0.8 }}
        className="relative"
      >
        <Logo reveal size={72} />
      </motion.div>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", bounce: 0, duration: 0.6, delay: 0.08 }}
        className={clsx("relative mt-10 w-full", wide ? "max-w-[620px]" : "max-w-[380px]")}
      >
        <h1 className="text-center text-[34px] leading-[1.1] font-bold tracking-[-0.035em]">{title}</h1>
        {subtitle && <p className="mx-auto mt-3 max-w-sm text-center text-[15px] text-ink-2">{subtitle}</p>}
        <div className="mt-9">{children}</div>
      </motion.div>
    </div>
  );
}
