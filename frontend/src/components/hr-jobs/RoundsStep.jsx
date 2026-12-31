import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { ArrowRight, Copy, GripVertical, Lock, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { Reorder, useDragControls } from "motion/react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";

import { Button, IconButton, Input, Menu, Modal, Select, Skeleton, useConfirm } from "@/components/ui";
import { ApiError, api, errorMessage } from "@/lib/api";
import { ROUND_TYPE } from "@/lib/format";

import { cutoffText, DEFAULT_LENGTH, FormatGlyph, FormatPicker, roundFacts, TEMPLATES } from "./rounds";
import { RoundStatusBadge } from "./shared";

export { cutoffText };

export function useJobRounds(jobId) {
  return useQuery({
    queryKey: ["hr", "rounds", jobId],
    queryFn: () => api.get(`/hr/rounds/?job=${jobId}`),
    enabled: !!jobId,
  });
}

export function RoundsStep({ jobId }) {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const rounds = useJobRounds(jobId);
  const [order, setOrder] = useState([]);
  const [creating, setCreating] = useState(false);
  const [fresh, setFresh] = useState(null);

  useEffect(() => {
    if (rounds.data) setOrder(rounds.data);
  }, [rounds.data]);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["hr", "rounds", jobId] });
    qc.invalidateQueries({ queryKey: ["hr", "job", jobId] });
    qc.invalidateQueries({ queryKey: ["hr", "jobs"] });
  };

  const reorder = useMutation({
    mutationFn: (ids) => api.post("/hr/rounds/reorder/", { ids }),
    onSuccess: (data) => qc.setQueryData(["hr", "rounds", jobId], data),
    onError: (e) => {
      toast.error(errorMessage(e));
      invalidate();
    },
  });
  const duplicate = useMutation({
    mutationFn: (id) => api.post(`/hr/rounds/${id}/duplicate/`),
    onSuccess: (round) => {
      setFresh(round.id);
      toast.success(`${round.title} added`);
      invalidate();
    },
    onError: (e) => toast.error(errorMessage(e)),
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
    return <PlanSkeleton />;
  }

  return (
    <div>
      {order.length === 0 ? (
        <EmptyPlan onAdd={() => setCreating(true)} />
      ) : (
        <>
          <p className="mb-4 flex items-center gap-1.5 px-1 text-[14px] text-ink-2">
            {locked ? (
              <>
                <Lock className="size-3.5 shrink-0" /> Rounds have started, so their order is fixed.
              </>
            ) : (
              "Candidates take the rounds in this order. Only those who clear a round's cutoff go on to the next."
            )}
          </p>
          <div className="relative">
            <span
              aria-hidden
              className="absolute top-8 bottom-8 left-[19px] w-px bg-gradient-to-b from-hairline via-hairline to-transparent sm:left-[23px]"
            />
            <Reorder.Group axis="y" values={order} onReorder={setOrder} className="relative space-y-3">
              {order.map((round, index) => (
                <PlanRow
                  key={round.id}
                  round={round}
                  index={index}
                  locked={locked}
                  fresh={fresh === round.id}
                  onDrop={() => {
                    const ids = order.map((r) => r.id);
                    if (ids.join() !== (rounds.data ?? []).map((r) => r.id).join()) reorder.mutate(ids);
                  }}
                  onDuplicate={() => duplicate.mutate(round.id)}
                  onDelete={async () => {
                    if (
                      await confirm({
                        title: `Remove ${round.title}?`,
                        body:
                          round.round_type === "test" && round.question_count
                            ? `Its ${round.question_count} questions will be deleted too.`
                            : "Its settings will be deleted.",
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
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="group relative mt-3 flex w-full items-center gap-3 rounded-card py-2 pr-4 text-left sm:gap-4"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full border border-dashed border-field/70 bg-canvas text-ink-2 transition-colors group-hover:border-accent group-hover:text-accent sm:size-12">
                  <Plus className="size-5" />
                </span>
                <span className="text-[15px] font-medium text-ink-2 transition-colors group-hover:text-accent">
                  Add round
                </span>
              </button>
            )}
          </div>
        </>
      )}

      <NewRoundModal
        open={creating}
        onClose={() => setCreating(false)}
        jobId={jobId}
        onCreated={(round) => {
          setCreating(false);
          setFresh(round.id);
          invalidate();
          if (round.round_type === "test") {
            toast.success(`${round.title} added`, {
              description: "Next, add its questions.",
              action: { label: "Add questions", onClick: () => navigate(`/hr/rounds/${round.id}`) },
            });
          } else {
            toast.success(`${round.title} added`);
          }
        }}
      />
    </div>
  );
}

/** The round plan in outline: the note above it, numbered handles on the rail and a card per round. */
function PlanSkeleton() {
  return (
    <div role="status" aria-label="Loading">
      <div className="mb-4 flex h-5 items-center px-1">
        <Skeleton className="h-3.5 w-[min(34rem,90%)] !rounded-full" />
      </div>
      <div className="relative">
        <span
          aria-hidden
          className="absolute top-8 bottom-8 left-[19px] w-px bg-gradient-to-b from-hairline via-hairline to-transparent sm:left-[23px]"
        />
        <ul className="relative space-y-3">
          {[
            ["w-32", "w-56"],
            ["w-44", "w-48"],
            ["w-40", "w-52"],
          ].map(([title, meta], i) => (
            <li key={i} className="relative flex items-center gap-3 sm:gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-[15px] font-semibold text-ink-3 tabular-nums shadow-card sm:size-12 sm:text-[17px]">
                {i + 1}
              </span>
              <div className="flex min-w-0 flex-1 items-center gap-3 rounded-card bg-surface p-3 pr-3 shadow-card sm:gap-4 sm:p-4 sm:pr-4">
                <Skeleton className="size-11 shrink-0 !rounded-[28%] max-sm:hidden" />
                <div className="min-w-0 flex-1">
                  <div className="flex h-6 items-center">
                    <Skeleton className={clsx("h-4 max-w-full !rounded-full", title)} />
                  </div>
                  <div className="mt-0.5 flex h-5 items-center">
                    <Skeleton className={clsx("h-3 max-w-full !rounded-full", meta)} />
                  </div>
                </div>
                <Skeleton className="h-9 w-[76px] shrink-0 !rounded-full max-sm:hidden" />
                <Skeleton className="size-8 shrink-0 !rounded-full" />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function EmptyPlan({ onAdd }) {
  return (
    <div className="rounded-card border border-dashed border-field/50 px-6 py-12 text-center">
      <div className="mx-auto flex w-fit -space-x-2.5">
        {["test", "interview", "live_practical"].map((t, i) => (
          <FormatGlyph
            key={t}
            type={t}
            size={44}
            className={clsx("ring-4 ring-canvas", i === 1 && "relative z-[1] -translate-y-1.5")}
          />
        ))}
      </div>
      <p className="mt-5 text-headline">Plan your rounds</p>
      <p className="mx-auto mt-1 max-w-sm text-[14px] text-ink-2">
        Name each round and choose how it runs: an online test, an interview or a live practical.
      </p>
      <Button className="mt-5" icon={<Plus className="size-4" />} onClick={onAdd}>
        Add the first round
      </Button>
    </div>
  );
}

function PlanRow({ round, index, locked, fresh, onDrop, onDuplicate, onDelete }) {
  const controls = useDragControls();
  const navigate = useNavigate();
  const needsQuestions = round.round_type === "test" && round.question_count === 0;
  return (
    <Reorder.Item
      value={round}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDrop}
      whileDrag={{ scale: 1.015, zIndex: 10 }}
      initial={fresh ? { opacity: 0, y: 10 } : false}
      animate={{ opacity: 1, y: 0 }}
      className="relative flex list-none items-center gap-3 sm:gap-4"
    >
      <button
        type="button"
        disabled={locked}
        onPointerDown={(e) => !locked && controls.start(e)}
        className={clsx(
          "group/handle relative grid size-10 shrink-0 touch-none place-items-center rounded-full bg-surface text-[15px] font-semibold tabular-nums shadow-card sm:size-12 sm:text-[17px]",
          locked ? "cursor-default" : "cursor-grab active:cursor-grabbing",
        )}
        aria-label={locked ? `Round ${index + 1}` : `Round ${index + 1}. Drag to reorder`}
      >
        <span className={clsx("transition-opacity", !locked && "group-hover/handle:opacity-0")}>{index + 1}</span>
        {!locked && (
          <GripVertical className="absolute size-4 text-ink-2 opacity-0 transition-opacity group-hover/handle:opacity-100" />
        )}
      </button>

      <div className="flex min-w-0 flex-1 items-center gap-3 rounded-card bg-surface p-3 pr-3 shadow-card sm:gap-4 sm:p-4 sm:pr-4">
        <FormatGlyph type={round.round_type} size={44} className="max-sm:hidden" />
        <Link to={`/hr/rounds/${round.id}`} className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate text-[17px] font-semibold leading-6 tracking-[-0.01em]">{round.title}</span>
            {round.status !== "draft" && <RoundStatusBadge status={round.status} />}
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[13px] leading-5 text-ink-2">
            <span className="font-medium text-ink">{ROUND_TYPE[round.round_type]}</span>
            {roundFacts(round).map((fact) => (
              <span key={fact} className={clsx("flex items-center gap-1.5", fact === "No questions yet" && "text-warning")}>
                <span aria-hidden className="text-ink-3">
                  ·
                </span>
                {fact}
              </span>
            ))}
          </span>
        </Link>
        <Link
          to={`/hr/rounds/${round.id}`}
          className={clsx(
            "flex h-9 shrink-0 items-center gap-1 rounded-full px-4 text-[14px] font-medium transition-colors max-sm:hidden",
            needsQuestions ? "bg-accent text-white hover:bg-accent-hover" : "bg-fill hover:bg-fill-2",
          )}
        >
          {needsQuestions ? "Add questions" : locked ? "Open" : "Edit"}
          <ArrowRight className="size-3.5" />
        </Link>
        <Menu
          trigger={(p) => (
            <IconButton label="More" size="sm" {...p}>
              <MoreHorizontal className="size-4" />
            </IconButton>
          )}
          items={[
            {
              label: needsQuestions ? "Add questions" : locked ? "Open" : "Edit",
              icon: <Pencil />,
              onClick: () => navigate(`/hr/rounds/${round.id}`),
            },
            { label: "Duplicate", icon: <Copy />, onClick: onDuplicate, disabled: locked },
            "divider",
            { label: "Remove", icon: <Trash2 />, onClick: onDelete, danger: true, disabled: locked },
          ]}
        />
      </div>
    </Reorder.Item>
  );
}

const BLANK = { title: "", round_type: "test", duration_minutes: "30", cutoff_type: "score", cutoff_value: "60" };

export function NewRoundModal({ open, onClose, jobId, onCreated }) {
  const [draft, setDraft] = useState(BLANK);
  const [errors, setErrors] = useState({});
  useEffect(() => {
    if (open) {
      setDraft(BLANK);
      setErrors({});
    }
  }, [open]);
  const set = (patch) => {
    setDraft((d) => ({ ...d, ...patch }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in patch))));
  };

  const create = useMutation({
    mutationFn: () =>
      api.post("/hr/rounds/", {
        job: jobId,
        title: draft.title.trim(),
        round_type: draft.round_type,
        duration_minutes: Number(draft.duration_minutes) || DEFAULT_LENGTH[draft.round_type],
        cutoff_type: draft.cutoff_type,
        cutoff_value: draft.cutoff_value || "0",
      }),
    onSuccess: onCreated,
    onError: (e) => {
      if (e instanceof ApiError) {
        setErrors(
          Object.fromEntries(
            ["title", "duration_minutes", "cutoff_value"].map((k) => [k, e.fieldError(k)]).filter(([, v]) => v),
          ),
        );
      }
      toast.error(errorMessage(e));
    },
  });

  const submit = (e) => {
    e?.preventDefault();
    if (!draft.title.trim()) {
      setErrors({ title: "Give the round a name." });
      return;
    }
    create.mutate();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="New round"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={create.isPending} onClick={submit}>
            Add round
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-6 pb-1">
        <div>
          <Input
            label="Round name"
            value={draft.title}
            onChange={(e) => set({ title: e.target.value })}
            error={errors.title}
            maxLength={120}
            required
          />
          <div className="mt-3 flex flex-wrap gap-1.5">
            {TEMPLATES.map((t) => {
              const on = draft.title.trim().toLowerCase() === t.title.toLowerCase();
              return (
                <button
                  key={t.title}
                  type="button"
                  onClick={() =>
                    set({
                      title: t.title,
                      round_type: t.round_type,
                      duration_minutes: String(t.duration_minutes),
                      cutoff_type: t.cutoff_type,
                      cutoff_value: String(t.cutoff_value),
                    })
                  }
                  className={clsx(
                    "h-8 rounded-full px-3 text-[13px] font-medium transition-colors",
                    on ? "bg-ink text-canvas" : "bg-fill text-ink-2 hover:bg-fill-2 hover:text-ink",
                  )}
                >
                  {t.title}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="mb-2.5 text-[15px] font-semibold">Format</div>
          <FormatPicker
            value={draft.round_type}
            onChange={(v) =>
              set({
                round_type: v,
                duration_minutes:
                  Number(draft.duration_minutes) === DEFAULT_LENGTH[draft.round_type]
                    ? String(DEFAULT_LENGTH[v])
                    : draft.duration_minutes,
              })
            }
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-[140px_1fr_150px]">
          <Input
            label="Length (min)"
            type="number"
            min={5}
            max={600}
            value={draft.duration_minutes}
            onChange={(e) => set({ duration_minutes: e.target.value })}
            error={errors.duration_minutes}
          />
          <Select
            label="Who moves on"
            value={draft.cutoff_type}
            onChange={(v) =>
              set({ cutoff_type: v, cutoff_value: v === "top_n" ? "10" : v === "percentile" ? "25" : "60" })
            }
            options={[
              { value: "score", label: "Everyone above a score" },
              { value: "top_n", label: "The top N candidates" },
              { value: "percentile", label: "The top percent" },
            ]}
          />
          <Input
            label={draft.cutoff_type === "score" ? "Pass mark (%)" : draft.cutoff_type === "top_n" ? "Top N" : "Top (%)"}
            type="number"
            min={draft.cutoff_type === "top_n" ? 1 : 0}
            max={draft.cutoff_type === "top_n" ? undefined : 100}
            value={draft.cutoff_value}
            onChange={(e) => set({ cutoff_value: e.target.value })}
            error={errors.cutoff_value}
          />
        </div>
        <p className="-mt-2 text-[13px] text-ink-2">
          {draft.round_type === "test"
            ? "Next, you'll add the questions. You'll pick the test window when you start the round."
            : "Once the round starts, you schedule each candidate's session. The scorecard is ready to edit."}
        </p>
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  );
}
