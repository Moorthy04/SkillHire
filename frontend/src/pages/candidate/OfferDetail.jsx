import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CalendarDays, Check, Download, MapPin, Timer, Wallet } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { toast } from "sonner";

import { OFFER_STATUS } from "@/components/candidate/shared";
import { useTitle } from "@/components/domain";
import { Badge, Button, ButtonLink, Card, EmptyState, Marker, OrgLogo, useConfirm } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { date, money } from "@/lib/format";
import { OfferSkeleton } from "@/skeletons/candidate";

const CONFETTI = ["#0071e3", "#34c759", "#ff9f0a", "#ff375f", "#bf5af2", "#5ac8fa"];

function Celebration({ company, onClose }) {
  return (
    <motion.div
      className="fixed inset-0 z-[90] grid place-items-center bg-canvas/80 backdrop-blur-xl"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        {Array.from({ length: 40 }, (_, i) => (
          <motion.span
            key={i}
            className="absolute top-1/2 left-1/2 block size-2.5 rounded-[3px]"
            style={{ background: CONFETTI[i % CONFETTI.length] }}
            initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
            animate={{
              x: Math.cos((i / 40) * Math.PI * 2) * (180 + (i % 5) * 60),
              y: Math.sin((i / 40) * Math.PI * 2) * (140 + (i % 7) * 40) + 220,
              opacity: 0,
              rotate: 360 * (i % 2 ? 1 : -1),
            }}
            transition={{ duration: 1.8 + (i % 4) * 0.2, ease: [0.2, 0.7, 0.3, 1] }}
          />
        ))}
      </div>
      <motion.div
        className="relative text-center"
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 20 }}
      >
        <span className="mx-auto grid size-24 place-items-center rounded-full bg-success text-white shadow-float">
          <Check className="size-12" strokeWidth={3} />
        </span>
        <h2 className="text-display mt-8">Welcome aboard.</h2>
        <p className="mt-3 text-[19px] text-ink-2">You've accepted your offer from {company}. Congratulations!</p>
        <Button className="mt-8" size="lg" onClick={onClose}>
          Done
        </Button>
      </motion.div>
    </motion.div>
  );
}

export default function CandidateOfferDetail() {
  const { id } = useParams();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [celebrate, setCelebrate] = useState(false);
  const query = useQuery({ queryKey: ["candidate", "offer", Number(id)], queryFn: () => api.get(`/offers/${id}/`) });
  useTitle(query.data ? `Offer · ${query.data.company_name}` : "Offer");

  const respond = useMutation({
    mutationFn: ({ accept, reason }) =>
      api.post(`/offers/${id}/${accept ? "accept" : "decline"}/`, accept ? {} : { reason }),
    onSuccess: (offer) => {
      qc.setQueryData(["candidate", "offer", Number(id)], offer);
      qc.invalidateQueries({ queryKey: ["candidate"] });
      if (offer.status === "accepted") setCelebrate(true);
      else toast("Offer declined. We've let the company know.");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (query.isPending) return <OfferSkeleton />;
  if (!query.data)
    return <EmptyState title="Offer not found" action={<ButtonLink to="/offers">Back to offers</ButtonLink>} />;
  const offer = query.data;
  const s = OFFER_STATUS[offer.status];
  const open = offer.status === "sent";

  const accept = async () => {
    const ok = await confirm({
      title: `Accept the offer from ${offer.company_name}?`,
      body: `You're accepting the role of ${offer.job_title} at ${money(offer.ctc, offer.currency)} CTC, joining on ${date(offer.joining_date)}.`,
      confirm: "Accept offer",
    });
    if (ok) respond.mutate({ accept: true });
  };
  const decline = async () => {
    const reason = await confirm({
      title: "Decline this offer?",
      body: "The company will be told straight away. This can't be undone.",
      confirm: "Decline offer",
      danger: true,
      reason: { label: "Anything you'd like to share? (optional)" },
    });
    if (reason) respond.mutate({ accept: false, reason: typeof reason === "string" ? reason : "" });
  };

  return (
    <div>
      <AnimatePresence>
        {celebrate && <Celebration company={offer.company_name} onClose={() => setCelebrate(false)} />}
      </AnimatePresence>
      <Link
        to="/offers"
        className="mb-6 inline-flex items-center gap-1.5 text-[14px] font-medium text-ink-2 transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-4" />
        Offers
      </Link>
      {open && (
        <motion.header
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", bounce: 0, duration: 0.7 }}
          className="relative mb-8 overflow-hidden rounded-sheet bg-gradient-to-br from-[#e3f8ea] via-[#e8f1ff] to-[#f1e9ff] px-7 py-9 sm:px-10 dark:from-[#12301d] dark:via-[#16243a] dark:to-[#241c38]"
        >
          <div className="text-[14px] font-semibold text-success">You've got an offer</div>
          <h1 className="mt-2 text-[clamp(2rem,4.5vw,3rem)] leading-[1.05] font-bold tracking-[-0.035em] text-balance">
            {offer.company_name} <Marker delay={0.5}>wants you on the team.</Marker>
          </h1>
          <p className="mt-3 text-[17px] text-ink-2">
            {offer.job_title} · {money(offer.ctc, offer.currency)} a year · reply by {date(offer.respond_by, "d MMM")}
          </p>
        </motion.header>
      )}
      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <motion.article
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 200, damping: 26 }}
          className="relative rounded-[6px] bg-surface px-8 py-12 text-ink shadow-[0_1px_2px_rgb(0_0_0/0.06),0_12px_40px_rgb(0_0_0/0.1)] dark:shadow-[0_0_0_0.5px_var(--hairline),0_12px_40px_rgb(0_0_0/0.5)] sm:px-14 sm:py-16"
        >
          <div className="flex items-center justify-between gap-4 border-b border-hairline pb-6">
            <div className="flex items-center gap-3">
              <OrgLogo name={offer.company_name} src={offer.company_logo} size={44} />
              <div className="text-[19px] font-semibold tracking-[-0.02em]">{offer.company_name}</div>
            </div>
            <div className="text-right text-[12px] text-ink-2">{date(offer.sent_at)}</div>
          </div>
          <h1 className="mt-8 text-[13px] font-semibold uppercase tracking-[0.08em] text-accent">
            Offer of employment
          </h1>
          <div className="mt-6 space-y-4 text-[15px] leading-[1.7]">
            {offer.body.split(/\n{2,}/).map((block, i) => (
              <p key={i} className="whitespace-pre-line">
                {block}
              </p>
            ))}
          </div>
        </motion.article>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card className="p-6">
            <Badge tone={s.tone}>{s.label}</Badge>
            <div className="mt-4 text-title-3">{offer.job_title}</div>
            <div className="text-[14px] text-ink-2">{offer.company_name}</div>
            <dl className="mt-6 space-y-4 text-[14px] [&_svg]:size-4 [&_svg]:text-ink-3">
              <div className="flex items-center gap-3">
                <Wallet />
                <div>
                  <dt className="text-ink-2">Annual CTC</dt>
                  <dd className="font-semibold">{money(offer.ctc, offer.currency)}</dd>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <CalendarDays />
                <div>
                  <dt className="text-ink-2">Joining date</dt>
                  <dd className="font-semibold">{date(offer.joining_date)}</dd>
                </div>
              </div>
              {offer.location && (
                <div className="flex items-center gap-3">
                  <MapPin />
                  <div>
                    <dt className="text-ink-2">Location</dt>
                    <dd className="font-semibold">{offer.location}</dd>
                  </div>
                </div>
              )}
              {open && (
                <div className="flex items-center gap-3">
                  <Timer />
                  <div>
                    <dt className="text-ink-2">Respond by</dt>
                    <dd className="font-semibold">{date(offer.respond_by)}</dd>
                  </div>
                </div>
              )}
            </dl>
            {open && (
              <div className="mt-6 grid gap-2">
                <Button size="lg" onClick={accept} loading={respond.isPending && respond.variables?.accept}>
                  Accept offer
                </Button>
                <Button variant="secondary" onClick={decline} disabled={respond.isPending}>
                  Decline
                </Button>
              </div>
            )}
            {offer.status === "declined" && offer.decline_reason && (
              <p className="mt-6 rounded-xl bg-fill p-3 text-[13px] text-ink-2">Your note: {offer.decline_reason}</p>
            )}
          </Card>
          {offer.pdf && (
            <a
              href={offer.pdf}
              target="_blank"
              rel="noreferrer"
              className="card flex items-center gap-3 p-4 text-[15px] font-medium transition-shadow hover:shadow-float"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-accent-soft text-accent">
                <Download className="size-5" />
              </span>
              Download PDF
            </a>
          )}
        </aside>
      </div>
    </div>
  );
}
