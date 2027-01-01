import { format } from "date-fns";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router";

import { Marker, Skeleton } from "@/components/ui";

import { greeting } from "./Greeting";

export function TextLink({ to, children }) {
  return (
    <Link to={to} className="inline-flex items-center gap-0.5 font-medium whitespace-nowrap text-accent hover:underline">
      {children}
      <ChevronRight className="size-4" />
    </Link>
  );
}

/**
 * The top of a home page, the way the Apple Store opens: today's date, a big greeting, and on the right a
 * two-tone line saying what matters, with a few links under it. Before the user is known (the signed-in window
 * still loading), the name and any link without a label shimmer in place.
 */
export function Masthead({ name, lead, rest, links = [], loading }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-12 gap-y-6 xl:flex-nowrap">
      <div className="min-w-0">
        <p className="text-[15px] font-semibold text-ink-2">{format(new Date(), "EEEE d MMMM")}</p>
        <h1 className="mt-1.5 text-[clamp(2.5rem,5.4vw,4.5rem)] leading-[1.04] font-bold tracking-[-0.04em] text-balance">
          {greeting()},{" "}
          {name ? (
            `${name.split(" ")[0]}.`
          ) : (
            <span aria-hidden className="skeleton inline-block h-[0.74em] w-[3.6em] !rounded-full align-[-0.02em]" />
          )}
        </h1>
      </div>
      {(lead || loading) && (
        <div className="w-full max-w-[380px] shrink-0 xl:w-auto xl:text-right">
          {lead ? (
            <p className="text-[22px] leading-[1.27] font-semibold tracking-[-0.022em] text-balance sm:text-[24px]">
              <Marker delay={0.3}>{lead}</Marker> {rest && <span className="text-ink-3">{rest}</span>}
            </p>
          ) : (
            <div role="status" aria-label="Loading" className="text-[22px] leading-[1.27] sm:text-[24px] xl:w-[340px]">
              {["w-[85%]", "w-3/5"].map((w) => (
                <div key={w} className="flex h-[1.27em] items-center xl:justify-end">
                  <Skeleton className={`h-[0.95em] !rounded-full ${w}`} />
                </div>
              ))}
            </div>
          )}
          {links.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[15px] xl:justify-end">
              {links.map((link) =>
                link.label ? (
                  <TextLink key={link.to} to={link.to}>
                    {link.label}
                  </TextLink>
                ) : (
                  <span key={link.to} className="flex h-[22px] items-center">
                    <Skeleton className="h-3.5 w-44 !rounded-full" />
                  </span>
                ),
              )}
            </div>
          )}
        </div>
      )}
    </header>
  );
}

/** A two-tone section heading with an optional link; on narrow screens the link drops under the heading. */
export function SectionHeading({ lead, rest, action }) {
  return (
    <div className="flex items-end justify-between gap-x-6 gap-y-3 max-sm:flex-wrap">
      <h2 className="text-section min-w-0 text-balance">
        <span>{lead}</span> {rest && <span className="tone-2">{rest}</span>}
      </h2>
      {action && <div className="shrink-0 pb-1.5">{action}</div>}
    </div>
  );
}

/** A card's title with a quiet link to everything it's a glimpse of. */
export function CardHead({ title, to, label }) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-6 pt-5 pb-3">
      <h2 className="text-title-3">{title}</h2>
      {to && (
        <Link to={to} className="text-[14px] font-medium whitespace-nowrap text-accent hover:underline">
          {label}
        </Link>
      )}
    </div>
  );
}
