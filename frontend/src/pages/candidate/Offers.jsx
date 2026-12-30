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
      <PageHeader title="Offers" subtitle="Offer letters from companies that selected you." />
      {query.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-24 rounded-card" />
          <Skeleton className="h-24 rounded-card" />
        </div>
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
                <OrgLogo name={offer.company_name} size={48} />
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
