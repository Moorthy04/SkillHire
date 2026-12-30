import clsx from "clsx";
import {
  BadgeCheck,
  Bookmark,
  Briefcase,
  Building2,
  CalendarClock,
  FileSignature,
  Home,
  LayoutGrid,
  LogOut,
  Menu as MenuIcon,
  Search,
  Settings,
  ShieldCheck,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { toast } from "sonner";

import { Avatar, ButtonLink, Menu, PageSpinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { HOME, useAuth } from "@/lib/auth";

import { Logo } from "./Logo";
import { NotificationBell } from "./Notifications";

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
  ],
};

const ROLE_LABEL = {
  candidate: "Candidate",
  hr: "Recruiter",
  super_admin: "Super Admin",
};

export function RequireAuth({ roles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageSpinner />;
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
            <span className="block text-[11px] leading-4 text-ink-2">{ROLE_LABEL[user.role]}</span>
          </span>
        </button>
      )}
      items={[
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

export function AppLayout({ children }) {
  const { user } = useAuth();
  const [drawer, setDrawer] = useState(false);
  const location = useLocation();
  useEffect(() => setDrawer(false), [location.pathname]);
  if (!user) return <PageSpinner />;

  return (
    <div className="min-h-dvh lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-hairline bg-surface-2/60 px-4 py-5 backdrop-blur-xl lg:flex">
        <Logo to={HOME[user.role]} className="mb-8 px-2" />
        <SideNav user={user} />
        <div className="mt-auto rounded-2xl bg-fill p-3 text-[12px] leading-4 text-ink-2">
          <div className="flex items-center gap-1.5 font-medium text-ink">
            <ShieldCheck className="size-3.5 text-success" /> {user.company?.name ?? ROLE_LABEL[user.role]}
          </div>
          <div className="mt-1 truncate">{user.email}</div>
        </div>
      </aside>

      <AnimatePresence>
        {drawer && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              className="absolute inset-0 bg-black/30"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawer(false)}
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 420, damping: 40 }}
              className="absolute inset-y-0 left-0 flex w-72 flex-col bg-canvas px-4 py-5"
            >
              <div className="mb-8 flex items-center justify-between px-2">
                <Logo to={HOME[user.role]} />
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

      <header className="glass sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-hairline px-4 sm:px-8">
        <button
          type="button"
          onClick={() => setDrawer(true)}
          className="grid size-10 place-items-center rounded-full hover:bg-fill lg:hidden"
          aria-label="Open menu"
        >
          <MenuIcon className="size-5" />
        </button>
        <Logo to={HOME[user.role]} className="lg:hidden" />
        <div className="ml-auto flex items-center gap-1">
          <NotificationBell />
          <UserMenu user={user} />
        </div>
      </header>
      <Banners user={user} />
      <main className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-8 sm:py-10">
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.25, 0.1, 0.25, 1] }}
        >
          {children ?? <Outlet />}
        </motion.div>
      </main>
    </div>
  );
}

function PublicNav() {
  const { user } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <header
      className={clsx(
        "sticky top-0 z-40 transition-[background-color,border-color] duration-300",
        scrolled ? "glass border-b border-hairline" : "border-b border-transparent",
      )}
    >
      <div className="mx-auto flex h-14 max-w-[1120px] items-center gap-6 px-5">
        <Logo />
        <nav className="hidden items-center gap-6 text-[13px] text-ink-2 md:flex">
          <NavLink
            to="/jobs"
            className={({ isActive }) => clsx("transition-colors hover:text-ink", isActive && "text-ink")}
          >
            Jobs
          </NavLink>
          <a href="/#companies" className="transition-colors hover:text-ink">
            For companies
          </a>
          <a href="/#candidates" className="transition-colors hover:text-ink">
            For job seekers
          </a>
          <a href="/#how" className="transition-colors hover:text-ink">
            How it works
          </a>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <ButtonLink to={HOME[user.role]} size="sm">
              Open dashboard
            </ButtonLink>
          ) : (
            <>
              <ButtonLink to="/login" variant="ghost" size="sm">
                Sign in
              </ButtonLink>
              <ButtonLink to="/register" size="sm">
                Get started
              </ButtonLink>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="border-t border-hairline bg-surface-2">
      <div className="mx-auto grid max-w-[1120px] gap-8 px-5 py-12 text-[13px] text-ink-2 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <Logo />
          <p className="mt-3 max-w-xs">
            Hiring, end to end. Post a role, assess fairly, interview live and send the offer — all in one place.
          </p>
        </div>
        <div className="space-y-2">
          <div className="font-medium text-ink">Product</div>
          <Link to="/jobs" className="block hover:text-ink">
            Browse jobs
          </Link>
          <Link to="/register?role=hr" className="block hover:text-ink">
            Hire with SkillHire
          </Link>
        </div>
        <div className="space-y-2">
          <div className="font-medium text-ink">Account</div>
          <Link to="/login" className="block hover:text-ink">
            Sign in
          </Link>
          <Link to="/register" className="block hover:text-ink">
            Create account
          </Link>
        </div>
      </div>
      <div className="mx-auto max-w-[1120px] border-t border-hairline px-5 py-5 text-[12px] text-ink-3">
        © {new Date().getFullYear()} SkillHire. All rights reserved.
      </div>
    </footer>
  );
}

export function PublicLayout({ children }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <PublicNav />
      <main className="flex-1">{children ?? <Outlet />}</main>
      <Footer />
    </div>
  );
}

/** Job pages sit inside the app shell for signed-in users and the marketing shell for visitors. */
export function AdaptiveLayout() {
  const { user, loading } = useAuth();
  if (loading) return <PageSpinner />;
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

export function AuthCard({ title, subtitle, children, wide }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center px-5 py-10">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(60%_60%_at_50%_0%,var(--accent-soft),transparent)]"
      />
      <Logo className="relative mb-10" />
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 30 }}
        className={clsx("card relative w-full p-8 sm:p-10", wide ? "max-w-2xl" : "max-w-[440px]")}
      >
        <h1 className="text-title-2 text-center">{title}</h1>
        {subtitle && <p className="mt-2 text-center text-[15px] text-ink-2">{subtitle}</p>}
        <div className="mt-8">{children}</div>
      </motion.div>
    </div>
  );
}
