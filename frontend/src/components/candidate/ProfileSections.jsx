import { Globe, Pencil } from "lucide-react";

import { GithubIcon, IconButton, LinkedinIcon, OrgLogo } from "@/components/ui";
import { byRecency, period } from "@/lib/format";

function TimelineItem({ logo, title, place, when, body, onEdit, editLabel }) {
  return (
    <li className="flex gap-4 py-5 first:pt-0 last:pb-0">
      <OrgLogo name={logo || "?"} size={48} />
      <div className="min-w-0 flex-1">
        <h3 className="text-[16px] leading-[1.3] font-semibold tracking-[-0.01em] text-pretty">{title}</h3>
        {place && <p className="mt-0.5 text-[14px] text-ink-2">{place}</p>}
        <p className="mt-0.5 text-[13px] text-ink-3 tabular-nums">{when}</p>
        {body && <p className="mt-2.5 text-[14px] leading-[1.55] text-pretty text-ink-2">{body}</p>}
      </div>
      {onEdit && (
        <IconButton label={editLabel} size="sm" onClick={onEdit} className="-mt-1 -mr-1.5">
          <Pencil className="size-4" />
        </IconButton>
      )}
    </li>
  );
}

/** Roles, newest first. `onEdit(index)` gets the role's place in the original list. */
export function ExperienceList({ items, onEdit }) {
  const sorted = byRecency(items.map((item, index) => ({ ...item, index })));
  return (
    <ol className="divide-y divide-hairline">
      {sorted.map((item) => (
        <TimelineItem
          key={item.index}
          logo={item.company}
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
          logo={item.school}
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

export const LINKS = [
  { key: "github_url", label: "GitHub", icon: GithubIcon },
  { key: "linkedin_url", label: "LinkedIn", icon: LinkedinIcon },
  { key: "portfolio_url", label: "Portfolio", icon: Globe },
];
