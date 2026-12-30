import { useMutation, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Download, Send, Undo2 } from "lucide-react";
import { toast } from "sonner";

import { Badge, Button, KeyValue, useConfirm } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { date, money } from "@/lib/format";

export const OFFER_STATUS = {
  draft: { label: "Draft", tone: "neutral" },
  sent: { label: "Awaiting response", tone: "accent" },
  accepted: { label: "Accepted", tone: "success" },
  declined: { label: "Declined", tone: "danger" },
  expired: { label: "Expired", tone: "warning" },
  withdrawn: { label: "Withdrawn", tone: "neutral" },
};

export function useOfferActions(offer, onDone) {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["hr"] });
    onDone?.();
  };
  const send = useMutation({
    mutationFn: () => api.post(`/hr/offers/${offer.id}/send/`),
    onSuccess: () => {
      toast.success("Offer sent", { description: `${offer.candidate} has been notified by email.` });
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const withdraw = useMutation({
    mutationFn: () => api.post(`/hr/offers/${offer.id}/withdraw/`),
    onSuccess: () => {
      toast.success("Offer withdrawn");
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return {
    send: async () => {
      const ok = await confirm({
        title: `Send the offer to ${offer.candidate}?`,
        body: "We'll generate the PDF letter and email them. Sent offers can't be edited, only withdrawn.",
        confirm: "Send offer",
      });
      if (ok) send.mutate();
    },
    withdraw: async () => {
      const ok = await confirm({
        title: "Withdraw this offer?",
        body:
          offer.status === "sent"
            ? "The candidate will be told the offer was withdrawn."
            : "The draft will be discarded.",
        confirm: "Withdraw",
        danger: true,
      });
      if (ok) withdraw.mutate();
    },
    sending: send.isPending,
    withdrawing: withdraw.isPending,
  };
}

export function OfferCard({ offer, showLetter, className }) {
  const actions = useOfferActions(offer);
  const status = OFFER_STATUS[offer.status];
  return (
    <div className={clsx("rounded-2xl border border-hairline p-5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[13px] text-ink-2">Offer letter</div>
          <div className="mt-0.5 text-[22px] font-semibold tracking-[-0.02em] tabular-nums">
            {money(offer.ctc, offer.currency)}
          </div>
        </div>
        <Badge tone={status.tone} dot>
          {status.label}
        </Badge>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
        <KeyValue label="Joining">{date(offer.joining_date)}</KeyValue>
        <KeyValue label="Respond by">{date(offer.respond_by)}</KeyValue>
        <KeyValue label="Location">{offer.location}</KeyValue>
        {offer.sent_at && <KeyValue label="Sent">{date(offer.sent_at)}</KeyValue>}
        {offer.responded_at && <KeyValue label="Responded">{date(offer.responded_at)}</KeyValue>}
      </dl>
      {offer.decline_reason && (
        <p className="mt-4 rounded-xl bg-fill/70 px-4 py-3 text-[14px] text-ink-2">“{offer.decline_reason}”</p>
      )}
      {showLetter && (
        <div className="mt-5 max-h-80 overflow-y-auto rounded-xl bg-surface-2 p-5 text-[14px] leading-6 whitespace-pre-wrap scrollbar-thin">
          {offer.body}
        </div>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        {offer.status === "draft" && (
          <Button icon={<Send className="size-4" />} loading={actions.sending} onClick={actions.send}>
            Send offer
          </Button>
        )}
        {offer.pdf && (
          <a
            href={offer.pdf}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-fill px-5 text-[15px] font-medium hover:bg-fill-2"
          >
            <Download className="size-4" />
            PDF
          </a>
        )}
        {(offer.status === "draft" || offer.status === "sent") && (
          <Button
            variant="ghost"
            icon={<Undo2 className="size-4" />}
            loading={actions.withdrawing}
            onClick={actions.withdraw}
            className="text-danger"
          >
            {offer.status === "draft" ? "Discard" : "Withdraw"}
          </Button>
        )}
      </div>
    </div>
  );
}
