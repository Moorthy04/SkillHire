import clsx from "clsx";
import { ArrowUpRight, BadgeCheck, BookOpen, Medal, Pencil, Plus, Sparkles, Trophy, UploadCloud } from "lucide-react";

import { handleOf, hostOf, platformOf, RESUME } from "@/components/candidate/platforms";
import { IconButton, OrgLogo } from "@/components/ui";
import { byRecency, monthLabel, parseMonth, period } from "@/lib/format";

/* Read-only pieces of a candidate's profile. The candidate's own page adds edit buttons; recruiters see the same
   pieces without them. */

/** A rounded tile tinted by the brand it stands for: a platform, the résumé or an achievement kind. */
export function BrandTile({ brand, icon: Icon, size = 40, className }) {
  return (
    <span
      aria-hidden
      className={clsx("brand-tile grid shrink-0 place-items-center", className)}
      style={{ "--brand": brand, width: size, height: size, borderRadius: Math.round(size * 0.27) }}
    >
      <span className="grid" style={{ width: Math.round(size * 0.5), height: Math.round(size * 0.5) }}>
        <Icon className="size-full" />
      </span>
    </span>
  );
}

function EditButton({ label, onClick, className }) {
  return (
    <IconButton label={label} size="sm" onClick={onClick} className={className}>
      <Pencil className="size-4" />
    </IconButton>
  );
}

function TimelineItem({ media, title, place, when, body, footer, onEdit, editLabel }) {
  return (
    <li className="flex gap-4 py-5 first:pt-0 last:pb-0">
      {media}
      <div className="min-w-0 flex-1">
        <h3 className="text-[16px] leading-[1.3] font-semibold tracking-[-0.01em] text-pretty">{title}</h3>
        {place && <p className="mt-0.5 text-[14px] text-ink-2">{place}</p>}
        {when && <p className="mt-0.5 text-[13px] text-ink-3 tabular-nums">{when}</p>}
        {body && <p className="mt-2.5 text-[14px] leading-[1.55] text-pretty text-ink-2">{body}</p>}
        {footer}
      </div>
      {onEdit && <EditButton label={editLabel} onClick={onEdit} className="-mt-1 -mr-1.5" />}
    </li>
  );
}

/* ------------------------------------------------------------------ experience and education */

/** Roles, newest first. `onEdit(index)` gets the role's place in the original list. */
export function ExperienceList({ items, onEdit }) {
  const sorted = byRecency(items.map((item, index) => ({ ...item, index })));
  return (
    <ol className="divide-y divide-hairline">
      {sorted.map((item) => (
        <TimelineItem
          key={item.index}
          media={<OrgLogo name={item.company || "?"} size={48} />}
          title={item.title}
          place={item.company}
          when={period(item.start, item.end)}
          body={item.summary}
          onEdit={onEdit && (() => onEdit(item.index))}
          editLabel={`Edit ${item.title}`}
        />
      ))}
    </ol>
  );
}

export function EducationList({ items, onEdit }) {
  const sorted = byRecency(items.map((item, index) => ({ ...item, index })));
  return (
    <ol className="divide-y divide-hairline">
      {sorted.map((item) => (
        <TimelineItem
          key={item.index}
          media={<OrgLogo name={item.school || "?"} size={48} />}
          title={item.school}
          place={[item.degree, item.score].filter(Boolean).join(" · ")}
          when={period(item.start, item.end, { length: false })}
          onEdit={onEdit && (() => onEdit(item.index))}
          editLabel={`Edit ${item.school}`}
        />
      ))}
    </ol>
  );
}

/* ------------------------------------------------------------------ links */

/** Profile links as rows: the platform's mark and name, then the handle, like the links on a LeetCode profile. */
export function LinkList({ links, className }) {
  return (
    <ul className={clsx("-mx-2", className)}>
      {links.map((url) => {
        const platform = platformOf(url);
        return (
          <li key={url}>
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="group flex h-11 items-center gap-3 rounded-xl px-2 transition-colors hover:bg-fill focus-ring"
            >
              <BrandTile brand={platform.brand} icon={platform.icon} size={28} />
              <span className="shrink-0 text-[14px] font-medium">{platform.name}</span>
              <span className="min-w-0 flex-1 truncate text-right text-[14px] text-ink-2">{handleOf(url)}</span>
              <ArrowUpRight className="size-3.5 shrink-0 text-ink-3 transition-colors group-hover:text-ink" />
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------------ featured */

/** The name Django stored a file under, without its clash-avoiding suffix: "resume_czsVd44.pdf" → "resume.pdf". */
export function storedName(url) {
  const name = decodeURIComponent(String(url).split("/").pop()?.split("?")[0] ?? "");
  return name.replace(/_[A-Za-z0-9]{7}(?=\.[^.]+$)/, "");
}

function FeaturedTile({ brand, icon: Icon, title, meta, summary, href, onEdit, editLabel }) {
  return (
    <li
      className={clsx(
        "group relative flex min-w-0 snap-start flex-col overflow-hidden rounded-[20px] bg-surface ring-1 ring-hairline",
        "transition-[translate,box-shadow] duration-300 ease-[var(--ease-apple)]",
        "hover:-translate-y-0.5 hover:shadow-[0_12px_32px_-12px_rgb(0_0_0/0.22)]",
        "has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-accent",
      )}
    >
      <div className="brand-tile grid h-[120px] place-items-center" style={{ "--brand": brand }}>
        <span className="grid size-14 place-items-center rounded-[16px] bg-surface shadow-[0_1px_2px_rgb(0_0_0/0.08),0_6px_16px_-6px_rgb(0_0_0/0.18)] transition-transform duration-300 ease-[var(--ease-apple)] group-hover:scale-105">
          <Icon className="size-7" />
        </span>
      </div>
      <div className="flex flex-1 flex-col px-4 pt-3.5 pb-4">
        <h3 className="line-clamp-2 text-[15px] leading-[1.3] font-semibold tracking-[-0.01em] text-pretty">
          <a href={href} target="_blank" rel="noreferrer" className="outline-none after:absolute after:inset-0">
            {title}
          </a>
        </h3>
        <p className="mt-0.5 truncate text-[13px] text-ink-3">{meta}</p>
        {summary && <p className="mt-2 line-clamp-2 text-[14px] leading-[1.45] text-pretty text-ink-2">{summary}</p>}
      </div>
      {onEdit && (
        <IconButton
          label={editLabel}
          size="sm"
          onClick={onEdit}
          className="absolute top-2.5 right-2.5 z-10 bg-surface/80 shadow-[0_1px_2px_rgb(0_0_0/0.12)] backdrop-blur-md hover:bg-surface"
        >
          <Pencil className="size-4" />
        </IconButton>
      )}
    </li>
  );
}

/** A dashed tile that invites the first item in. */
function InviteTile({ icon: Icon, title, body, onClick }) {
  return (
    <li className="min-w-0 snap-start">
      <button
        type="button"
        onClick={onClick}
        className={clsx(
          "flex h-full min-h-[212px] w-full flex-col items-center justify-center gap-3 rounded-[20px] border border-dashed border-field/60 px-6 text-center",
          "transition-colors hover:border-accent hover:bg-accent-soft/50 focus-ring",
        )}
      >
        <span className="grid size-12 place-items-center rounded-full bg-fill text-ink-2">
          <Icon className="size-5" />
        </span>
        <span>
          <span className="block text-[15px] font-semibold">{title}</span>
          <span className="mt-0.5 block text-[13px] text-ink-2">{body}</span>
        </span>
      </button>
    </li>
  );
}

/**
 * Work the candidate wants seen first: the résumé, then projects, profiles and talks.
 * With `onEdit` the candidate can change each tile, replace the résumé and add the first item.
 */
export function FeaturedGrid({ items, resume, onEdit, onResume, onAdd }) {
  const editable = Boolean(onEdit);
  return (
    <div className="@container">
      {/* A swipeable row on phones, like LinkedIn's; a grid once there's room. */}
      <ul
        className={clsx(
          "-mx-6 grid snap-x snap-mandatory auto-cols-[78%] grid-flow-col gap-3 overflow-x-auto scroll-px-6 px-6 pb-1",
          "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          "@md:mx-0 @md:auto-cols-auto @md:grid-flow-row @md:grid-cols-2 @md:gap-4 @md:overflow-visible @md:px-0 @md:pb-0",
          "@3xl:grid-cols-3",
        )}
      >
        {resume ? (
          <FeaturedTile
            brand={RESUME.brand}
            icon={RESUME.icon}
            title="Résumé"
            meta={storedName(resume)}
            summary="Sent with every application."
            href={resume}
            onEdit={onResume}
            editLabel="Replace résumé"
          />
        ) : (
          editable && (
            <InviteTile icon={UploadCloud} title="Upload your résumé" body="PDF, DOC or DOCX" onClick={onResume} />
          )
        )}
        {items.map((item, index) => {
          const platform = platformOf(item.url);
          return (
            <FeaturedTile
              key={`${item.url}-${index}`}
              brand={platform.brand}
              icon={platform.icon}
              title={item.title}
              meta={hostOf(item.url)}
              summary={item.summary}
              href={item.url}
              onEdit={onEdit && (() => onEdit(index))}
              editLabel={`Edit ${item.title}`}
            />
          );
        })}
        {editable && items.length === 0 && (
          <InviteTile icon={Plus} title="Feature your best work" body="A project, a profile or a talk." onClick={onAdd} />
        )}
      </ul>
    </div>
  );
}

/** One featured tile on its own, as it will look on the profile. */
export function FeaturedPreview({ item }) {
  const platform = platformOf(item.url);
  return (
    <ul>
      <FeaturedTile
        brand={platform.brand}
        icon={platform.icon}
        title={item.title}
        meta={hostOf(item.url)}
        summary={item.summary}
        href={item.url}
      />
    </ul>
  );
}

/* ------------------------------------------------------------------ achievements */

export const ACHIEVEMENT_KINDS = {
  award: { label: "Award", icon: Trophy, brand: "#f5a524" },
  certification: { label: "Certification", icon: BadgeCheck, brand: "#0a84ff" },
  competition: { label: "Contest", icon: Medal, brand: "#8e5cf0" },
  publication: { label: "Publication", icon: BookOpen, brand: "#14a38b" },
  other: { label: "Achievement", icon: Sparkles, brand: "var(--ink)" },
};

/** Newest first; undated ones last, in the order they were added. */
function byDate(items) {
  const key = (item) => {
    const p = parseMonth(item.date);
    return p ? p.year * 12 + (p.month ?? 12) : -1;
  };
  return [...items].sort((a, b) => key(b) - key(a));
}

export function AchievementList({ items, onEdit }) {
  const sorted = byDate(items.map((item, index) => ({ ...item, index })));
  return (
    <ol className="divide-y divide-hairline">
      {sorted.map((item) => {
        const kind = ACHIEVEMENT_KINDS[item.kind] ?? ACHIEVEMENT_KINDS.other;
        return (
          <TimelineItem
            key={item.index}
            media={<BrandTile brand={kind.brand} icon={kind.icon} size={48} />}
            title={item.title}
            place={[kind.label, item.issuer].filter(Boolean).join(" · ")}
            when={item.date ? monthLabel(item.date) : ""}
            body={item.summary}
            footer={
              item.url && (
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium ring-1 ring-hairline transition-colors ring-inset hover:bg-fill focus-ring"
                >
                  {item.kind === "certification" ? "Show credential" : "Open link"}
                  <ArrowUpRight className="size-3.5 text-ink-3" />
                </a>
              )
            }
            onEdit={onEdit && (() => onEdit(item.index))}
            editLabel={`Edit ${item.title}`}
          />
        );
      })}
    </ol>
  );
}
