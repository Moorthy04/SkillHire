import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { ArrowRight, GripVertical, Lock, Plus, Trash2 } from "lucide-react";
import { AnimatePresence, Reorder, useDragControls } from "motion/react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";

import { RoundIcon } from "@/components/domain";
import { Badge, Button, Card, IconButton, Modal, Skeleton, useConfirm } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { plural, ROUND_TYPE } from "@/lib/format";

import { CUTOFF_LABEL, RoundStatusBadge } from "./shared";

export const ROUND_CHOICES = [
  { type: "aptitude", title: "Aptitude test", body: "Logical reasoning and quantitative questions, auto-graded." },
  { type: "mcq", title: "Technical MCQ", body: "Multiple-choice questions on the skills the role needs." },
  {
    type: "coding",
    title: "Coding round",
    body: "Problems solved in a code editor, graded against hidden test cases.",
  },
  {
    type: "live_practical",
    title: "Live practical",
    body: "The candidate shares their screen and codes a task live on a video call.",
  },
  { type: "interview", title: "One-on-one interview", body: "A video conversation scored with your team's scorecard." },
];

export function useJobRounds(jobId) {
  return useQuery({
    queryKey: ["hr", "rounds", jobId],
    queryFn: () => api.get(`/hr/rounds/?job=${jobId}`),
    enabled: !!jobId,
  });
}

export function cutoffText(round) {
  if (round.cutoff_type === "score") return `Pass at ${Number(round.cutoff_value)}%`;
  if (round.cutoff_type === "top_n") return `Top ${Number(round.cutoff_value)}`;
  return `Top ${Number(round.cutoff_value)}%`;
}

export function RoundsStep({ jobId }) {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const rounds = useJobRounds(jobId);
  const [order, setOrder] = useState([]);
  const [picker, setPicker] = useState(false);

  useEffect(() => {
    if (rounds.data) setOrder(rounds.data);
  }, [rounds.data]);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["hr", "rounds", jobId] });
    qc.invalidateQueries({ queryKey: ["hr", "job", jobId] });
    qc.invalidateQueries({ queryKey: ["hr", "jobs"] });
  };

  const add = useMutation({
    mutationFn: (type) => api.post("/hr/rounds/", { job: jobId, title: ROUND_TYPE[type], round_type: type }),
    onSuccess: (round) => {
      toast.success(`${round.title} added`, { description: "Open it to add questions, timing and the cutoff." });
      setPicker(false);
      invalidate();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const reorder = useMutation({
    mutationFn: (ids) => api.post("/hr/rounds/reorder/", { ids }),
    onSuccess: (data) => qc.setQueryData(["hr", "rounds", jobId], data),
    onError: (e) => {
      toast.error(errorMessage(e));
      invalidate();
    },
  });
  const remove = useMutation({
    mutationFn: (id) => api.delete(`/hr/rounds/${id}/`),
    onSuccess: () => {
      toast.success("Round removed");
      invalidate();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const locked = order.some((r) => r.status !== "draft");

  if (rounds.isPending) {
    return (
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-20 !rounded-2xl" />
        ))}
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 rounded-2xl bg-fill/60 p-4 text-[14px] text-ink-2">
        Candidates move through rounds in this order. After each round you apply its cutoff, and only those who clear it
        go on to the next.
        {locked && (
          <span className="mt-1 flex items-center gap-1.5 font-medium text-ink">
            <Lock className="size-3.5" /> The process has started, so the order is fixed.
          </span>
        )}
      </div>

      {order.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-field/50 px-6 py-12 text-center">
          <p className="text-headline">No rounds yet</p>
          <p className="mx-auto mt-1 max-w-sm text-[14px] text-ink-2">
            Most roles use a test or two followed by a live round. Add your first one to get started.
          </p>
          <Button className="mt-5" icon={<Plus className="size-4" />} onClick={() => setPicker(true)}>
            Add a round
          </Button>
        </div>
      ) : (
        <>
          <Reorder.Group axis="y" values={order} onReorder={setOrder} className="space-y-3">
            {order.map((round, index) => (
              <RoundRow
                key={round.id}
                round={round}
                index={index}
                locked={locked}
                onDrop={() => {
                  const ids = order.map((r) => r.id);
                  if (ids.join() !== (rounds.data ?? []).map((r) => r.id).join()) reorder.mutate(ids);
                }}
                onDelete={async () => {
                  if (
                    await confirm({
                      title: `Remove ${round.title}?`,
                      body: "Its questions and settings will be deleted.",
                      confirm: "Remove",
                      danger: true,
                    })
                  ) {
                    remove.mutate(round.id);
                  }
                }}
              />
            ))}
          </Reorder.Group>
          {!locked && (
            <Button
              variant="secondary"
              className="mt-4"
              icon={<Plus className="size-4" />}
              onClick={() => setPicker(true)}
            >
              Add round
            </Button>
          )}
        </>
      )}

      <Modal
        open={picker}
        onClose={() => setPicker(false)}
        size="lg"
        title="Add a round"
        description="Pick the kind of round. You'll set its details next."
      >
        <div className="grid gap-3 pb-2 sm:grid-cols-2">
          {ROUND_CHOICES.map((choice) => (
            <button
              key={choice.type}
              type="button"
              disabled={add.isPending}
              onClick={() => add.mutate(choice.type)}
              className="group flex items-start gap-4 rounded-2xl border border-hairline p-4 text-left transition-[border-color,box-shadow,transform] hover:border-accent/50 hover:shadow-card active:scale-[0.99] disabled:opacity-50"
            >
              <RoundIcon type={choice.type} size={44} />
              <span className="min-w-0">
                <span className="block text-headline">{choice.title}</span>
                <span className="mt-0.5 block text-[13px] leading-[18px] text-ink-2">{choice.body}</span>
              </span>
            </button>
          ))}
        </div>
      </Modal>
    </div>
  );
}

function RoundRow({ round, index, locked, onDrop, onDelete }) {
  const controls = useDragControls();
  const needsQuestions =
    round.round_type !== "live_practical" && round.round_type !== "interview" && round.question_count === 0;
  return (
    <Reorder.Item
      value={round}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDrop}
      whileDrag={{ scale: 1.01 }}
      className="list-none"
    >
      <Card className="flex items-center gap-3 p-3 pr-4 sm:gap-4">
        <button
          type="button"
          disabled={locked}
          onPointerDown={(e) => !locked && controls.start(e)}
          className={clsx(
            "grid size-8 touch-none place-items-center rounded-lg text-ink-3",
            locked ? "opacity-30" : "cursor-grab hover:bg-fill active:cursor-grabbing",
          )}
          aria-label="Drag to reorder"
        >
          <GripVertical className="size-4" />
        </button>
        <span className="w-6 text-center text-[13px] font-semibold tabular-nums text-ink-3">{index + 1}</span>
        <RoundIcon type={round.round_type} size={40} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-headline">{round.title}</span>
            {round.status !== "draft" && <RoundStatusBadge status={round.status} />}
          </div>
          <div className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] text-ink-2">
            <span>{ROUND_TYPE[round.round_type]}</span>
            {round.round_type !== "interview" && round.round_type !== "live_practical" ? (
              <span>
                {plural(round.question_count, "question")} · {round.duration_minutes} min
              </span>
            ) : (
              <span>{plural(round.rubric.length, "criterion", "criteria")}</span>
            )}
            <span title={CUTOFF_LABEL[round.cutoff_type]}>{cutoffText(round)}</span>
          </div>
        </div>
        <AnimatePresence>{needsQuestions && <Badge tone="warning">Needs questions</Badge>}</AnimatePresence>
        <Link
          to={`/hr/rounds/${round.id}`}
          className="flex h-8 items-center gap-1 rounded-full bg-fill px-3.5 text-[13px] font-medium transition-colors hover:bg-fill-2"
        >
          Set up <ArrowRight className="size-3.5" />
        </Link>
        {!locked && (
          <IconButton label="Remove round" size="sm" onClick={onDelete} className="hover:!text-danger">
            <Trash2 className="size-4" />
          </IconButton>
        )}
      </Card>
    </Reorder.Item>
  );
}
