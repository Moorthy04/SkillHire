import { useQuery } from "@tanstack/react-query";
import { FileSignature, LayoutTemplate } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { useTitle } from "@/components/domain";
import { OFFER_STATUS, OfferCard } from "@/components/hr/OfferCard";
import { Avatar, Badge, ButtonLink, Card, EmptyState, Modal, PageHeader, Segmented, Skeleton } from "@/components/ui";
import { api, qs } from "@/lib/api";
import { date, money } from "@/lib/format";

export default function HrOffers() {
  useTitle("Offers");
  const [status, setStatus] = useState("");
  const [openId, setOpenId] = useState(null);
  const { data, isPending } = useQuery({
    queryKey: ["hr", "offers", status],
    queryFn: () => api.get(`/hr/offers/${qs({ status, page_size: 100 })}`),
  });
  const all = useQuery({
    queryKey: ["hr", "offers", "all"],
    queryFn: () => api.get("/hr/offers/?page_size=200"),
  });
  const counts = (all.data?.results ?? []).reduce((acc, o) => ({ ...acc, [o.status]: (acc[o.status] ?? 0) + 1 }), {});
  const accepted = counts.accepted ?? 0;
  const responded = accepted + (counts.declined ?? 0) + (counts.expired ?? 0);
  const open = data?.results.find((o) => o.id === openId) ?? all.data?.results.find((o) => o.id === openId);

  return (
    <>
      <PageHeader
        title="Offers"
        subtitle={
          responded
            ? `${Math.round((100 * accepted) / responded)}% of answered offers were accepted.`
            : "Offer letters you've drafted and sent."
        }
        actions={
          <ButtonLink to="/hr/offers/templates" variant="secondary" icon={<LayoutTemplate className="size-4" />}>
            Letter templates
          </ButtonLink>
        }
      />

      <Segmented
        className="mb-6"
        value={status}
        onChange={setStatus}
        options={[
          { value: "", label: "All", count: all.data?.count },
          { value: "draft", label: "Drafts", count: counts.draft ?? 0 },
          { value: "sent", label: "Awaiting", count: counts.sent ?? 0 },
          { value: "accepted", label: "Accepted", count: counts.accepted ?? 0 },
          { value: "declined", label: "Declined", count: counts.declined ?? 0 },
          { value: "expired", label: "Expired", count: counts.expired ?? 0 },
        ]}
      />

      <Card className="overflow-hidden">
        {isPending ? (
          <div className="space-y-3 p-6">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : !data?.results.length ? (
          <EmptyState
            icon={<FileSignature className="size-6" />}
            title={status ? "Nothing here" : "No offers yet"}
            body="When you select a candidate, create their offer from their profile."
            action={
              !status ? (
                <ButtonLink to="/hr/candidates?status=selected" variant="secondary">
                  See selected candidates
                </ButtonLink>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left">
              <thead>
                <tr className="border-b border-hairline text-[12px] uppercase tracking-wide text-ink-3">
                  <th className="px-6 py-3 font-medium">Candidate</th>
                  <th className="px-3 py-3 font-medium">CTC</th>
                  <th className="px-3 py-3 font-medium">Joining</th>
                  <th className="px-3 py-3 font-medium">Respond by</th>
                  <th className="px-6 py-3 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {data.results.map((o) => (
                  <tr
                    key={o.id}
                    onClick={() => setOpenId(o.id)}
                    className="cursor-pointer transition-colors hover:bg-fill/60"
                  >
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar name={o.candidate} size={36} />
                        <div className="min-w-0">
                          <div className="truncate text-[15px] font-medium">{o.candidate}</div>
                          <div className="truncate text-[13px] text-ink-2">{o.job_title}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-[15px] font-medium tabular-nums">{money(o.ctc, o.currency)}</td>
                    <td className="px-3 py-3.5 text-[14px] text-ink-2">{date(o.joining_date)}</td>
                    <td className="px-3 py-3.5 text-[14px] text-ink-2">{date(o.respond_by)}</td>
                    <td className="px-6 py-3.5 text-right">
                      <Badge tone={OFFER_STATUS[o.status].tone} dot>
                        {OFFER_STATUS[o.status].label}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={!!open}
        onClose={() => setOpenId(null)}
        size="lg"
        title={open?.candidate}
        description={
          open ? (
            <Link to={`/hr/applications/${open.application}`} className="text-accent hover:underline">
              {open.job_title} · view candidate
            </Link>
          ) : undefined
        }
      >
        {open && <OfferCard offer={open} showLetter className="mb-2" />}
      </Modal>
    </>
  );
}
