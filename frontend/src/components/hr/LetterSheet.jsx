import clsx from "clsx";

import { OrgLogo, Skeleton } from "@/components/ui";

/* What each placeholder in an offer letter stands for, as HR sees it in the template editor. */
export const PLACEHOLDER_LABEL = {
  candidate_name: "Candidate",
  job_title: "Job title",
  company_name: "Company",
  ctc: "CTC",
  location: "Location",
  joining_date: "Joining date",
  respond_by: "Respond by",
  signatory_name: "Signed by",
  signatory_title: "Signer title",
};

/**
 * An offer letter shown as the page it becomes: a sheet of paper resting on a soft desk, with the company's
 * letterhead on top. Used wherever HR previews a letter before it's sent. Without a company (not loaded yet) the
 * letterhead shimmers.
 */
export function LetterSheet({ company, logo, body, label = "Preview", badge, className }) {
  return (
    <div className={clsx("rounded-card bg-fill/70 p-4 sm:p-6", className)}>
      <div className="mb-3 flex items-center justify-between px-1">
        <span className="text-[13px] font-medium text-ink-2">{label}</span>
        {badge}
      </div>
      <article className="rounded-[10px] bg-surface px-7 py-9 text-ink shadow-[0_0_0_0.5px_rgb(0_0_0/0.06),0_2px_4px_rgb(0_0_0/0.04),0_24px_48px_-20px_rgb(0_0_0/0.22)] dark:bg-elevated dark:shadow-[0_0_0_0.5px_var(--hairline),0_24px_48px_-20px_rgb(0_0_0/0.6)] sm:px-10 sm:py-11">
        <header className="flex items-center gap-3 border-b border-hairline pb-5">
          {company == null ? (
            <>
              <Skeleton className="size-[34px] shrink-0 !rounded-[22%]" />
              <Skeleton className="h-4 w-32 !rounded-full" />
            </>
          ) : (
            <>
              <OrgLogo name={company} src={logo} size={34} />
              <span className="text-[16px] font-semibold tracking-[-0.015em]">{company}</span>
            </>
          )}
        </header>
        <h3 className="mt-7 text-[13px] font-semibold tracking-[0.08em] text-ink-2 uppercase">Offer of employment</h3>
        {body ? (
          <div className="mt-4 text-[14px] leading-[1.75] whitespace-pre-wrap">{body}</div>
        ) : (
          <div className="mt-5 space-y-2.5">
            {Array.from({ length: 9 }).map((_, i) => (
              <Skeleton key={i} className="h-3" />
            ))}
          </div>
        )}
      </article>
    </div>
  );
}
