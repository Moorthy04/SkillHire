import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Hourglass } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Avatar, Button, Input, Modal } from "@/components/ui";
import { ApiError, api, errorMessage } from "@/lib/api";
import { dateTime, fromLocalInput, midSentence, toLocalInput } from "@/lib/format";

/** The suggested deadline starts from whichever is later: now, or the round's own deadline. */
function baseFor(round) {
  const closes = round?.closes_at ? new Date(round.closes_at).getTime() : 0;
  return toLocalInput(new Date(Math.max(Date.now(), closes)).toISOString());
}

function endOfNextDay(base) {
  const d = new Date(base);
  d.setDate(d.getDate() + 1);
  d.setHours(23, 59, 0, 0);
  return toLocalInput(d.toISOString());
}

/** "Opened today, 8:40 AM · closes Sunday, 9:40 AM": the round's own window, so the new deadline has context.
 *  Without a start time it falls back to the close alone. */
function windowLine(round) {
  const closes = round.closes_at ? `closes ${midSentence(dateTime(round.closes_at))}` : null;
  if (!round.opens_at) return closes && `The round ${closes}`;
  const begun = new Date(round.opens_at).getTime() <= Date.now();
  const fixed = round.schedule_mode === "fixed";
  const verb = fixed ? (begun ? "Started" : "Starts") : begun ? "Opened" : "Opens";
  return [`${verb} ${midSentence(dateTime(round.opens_at))}`, closes].filter(Boolean).join(" · ");
}

/** One candidate's own deadline: they can start any time before it and get the full timer. */
export function ExtendModal({ round, row, onClose }) {
  const qc = useQueryClient();
  const [until, setUntil] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!row) return;
    setUntil(row.extended_until ? toLocalInput(row.extended_until) : endOfNextDay(baseFor(round)));
    setError("");
  }, [row, round]);

  const save = useMutation({
    mutationFn: (value) => api.post(`/hr/rounds/${round.id}/extend/`, { progress: row.progress_id, until: value }),
    onSuccess: (res) => {
      toast.success(
        res.extended_until
          ? `${row.candidate.name} has until ${dateTime(res.extended_until)}`
          : `${row.candidate.name}'s extra time was taken back`,
        { description: "They've been notified." },
      );
      qc.invalidateQueries({ queryKey: ["hr", "ranking", round.id] });
      onClose();
    },
    onError: (e) => {
      if (e instanceof ApiError && e.fieldError("until")) setError(e.fieldError("until"));
      else toast.error(errorMessage(e));
    },
  });

  const running = row?.status === "in_progress";
  return (
    <Modal
      open={!!row}
      onClose={onClose}
      title="Give more time"
      description="A new deadline for this candidate only. Everyone else keeps the round's own."
      footer={
        <>
          {row?.extended_until && (
            <Button
              variant="ghost"
              className="mr-auto text-danger"
              loading={save.isPending && save.variables === null}
              onClick={() => save.mutate(null)}
            >
              Take it back
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            icon={<Hourglass className="size-4" />}
            loading={save.isPending && save.variables !== null}
            disabled={!until}
            onClick={() => save.mutate(fromLocalInput(until))}
          >
            Give more time
          </Button>
        </>
      }
    >
      {row && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Avatar name={row.candidate.name} src={row.candidate.avatar} size={36} />
            <div className="min-w-0">
              <div className="truncate font-medium">{row.candidate.name}</div>
              <div className="truncate text-[13px] text-ink-2">
                {windowLine(round) ?? row.candidate.email}
              </div>
            </div>
          </div>
          <Input
            label="New deadline"
            type="datetime-local"
            value={until}
            onChange={(e) => {
              setUntil(e.target.value);
              setError("");
            }}
            error={error || undefined}
          />
          <p className="rounded-2xl bg-fill/60 p-4 text-[14px] leading-[1.5] text-ink-2">
            {running
              ? "They're taking the test now. Their timer stretches to the full time, up to the new deadline."
              : `They can start any time before it and get the full ${round.duration_minutes} minutes.`}{" "}
            They&rsquo;re notified, and reminded a day before if they haven&rsquo;t started.
          </p>
        </div>
      )}
    </Modal>
  );
}
