import { useQuery } from "@tanstack/react-query";
import { ChevronRight, FileSignature } from "lucide-react";
import { Link } from "react-router";

import { OFFER_STATUS } from "@/components/candidate/shared";
import { useTitle } from "@/components/domain";
import { Badge, ButtonLink, Card, EmptyState, OrgLogo, PageHeader, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { date, money } from "@/lib/format";

export default function CandidateOffers() {
  useTitle("Offers");
  const query = useQuery({ queryKey: ["candidate", "offers"], queryFn: () => api.get("/offers/") });
  const offers = query.data ?? [];
  return (
    <div>
      <PageHeader title="Offers" />
      {query.isPending ? (
        <OffersSkeleton />
      ) : offers.length ? (
        <div className="space-y-3">
          {offers.map((offer) => {
            const s = OFFER_STATUS[offer.status];
            return (
              <Link
                key={offer.id}
                to={`/offers/${offer.id}`}
                className="card group flex items-center gap-4 p-5 transition-shadow hover:shadow-float"
              >
                <OrgLogo name={offer.company_name} src={offer.company_logo} size={48} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-headline">{offer.job_title}</div>
                  <div className="truncate text-[13px] text-ink-2">
                    {offer.company_name} · {money(offer.ctc, offer.currency)} CTC · joining {date(offer.joining_date)}
                  </div>
                </div>
                <div className="hidden text-right sm:block">
                  <Badge tone={s.tone}>{s.label}</Badge>
                  {offer.status === "sent" && (
                    <div className="mt-1 text-[12px] text-ink-2">Reply by {date(offer.respond_by)}</div>
                  )}
                </div>
                <ChevronRight className="size-5 text-ink-3 transition-transform group-hover:translate-x-0.5" />
              </Link>
            );
          })}
        </div>
      ) : (
        <Card>
          <EmptyState
            icon={<FileSignature className="size-6" />}
            title="No offers yet"
            body="When a company selects you, its offer letter arrives here — and in your inbox."
            action={
              <ButtonLink to="/applications" variant="secondary">
                View applications
              </ButtonLink>
            }
          />
        </Card>
      )}
    </div>
  );
}

/** Offer rows in outline: logo, role, the money-and-dates line, the status badge with its reply-by and the chevron. */
function OffersSkeleton() {
  const rows = [
    ["w-2/5", "w-3/4", "w-[132px]", true],
    ["w-1/3", "w-2/3", "w-20", false],
  ];
  return (
    <div role="status" aria-label="Loading" className="space-y-3">
      {rows.map(([title, meta, badge, reply], i) => (
        <div key={i} className="card flex items-center gap-4 p-5">
          <Skeleton className="size-12 shrink-0 !rounded-[22%]" />
          <div className="min-w-0 flex-1">
            <div className="flex h-5 items-center">
              <Skeleton className={`h-3.5 ${title} !rounded-full`} />
            </div>
            <div className="flex h-[18px] items-center">
              <Skeleton className={`h-3 ${meta} !rounded-full`} />
            </div>
          </div>
          <div className="hidden flex-col items-end sm:flex">
            <Skeleton className={`h-6 ${badge} !rounded-full`} />
            {reply && <Skeleton className="mt-1.5 h-2.5 w-24 !rounded-full" />}
          </div>
          <Skeleton className="size-5 shrink-0 !rounded-md" />
        </div>
      ))}
    </div>
  );
}
