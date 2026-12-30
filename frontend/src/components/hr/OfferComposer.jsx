import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { addDays, format } from "date-fns";
import { FileText, PenLine } from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button, Input, Modal, Select, Skeleton, Textarea } from "@/components/ui";
import { api } from "@/lib/api";
import { useUser } from "@/lib/auth";
import { money } from "@/lib/format";
import { applyServerErrors } from "@/lib/forms";

const schema = z.object({
  template: z.number().nullable(),
  ctc: z
    .string()
    .min(1, "Enter the annual CTC.")
    .refine((v) => Number(v) > 0, "Enter the annual CTC."),
  joining_date: z.string().min(1, "Pick a joining date."),
  respond_by: z.string().min(1, "Pick a response deadline."),
  location: z.string(),
  signatory_name: z.string().min(1, "Who signs the letter?"),
  signatory_title: z.string().min(1, "Add their title."),
});

export function OfferComposer({ open, onClose, applicationId, candidateName, defaultLocation }) {
  const user = useUser();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(null);
  const templates = useQuery({
    queryKey: ["hr", "offer-templates"],
    queryFn: () => api.get("/hr/offer-templates/"),
    enabled: open,
  });

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      template: null,
      ctc: "",
      joining_date: format(addDays(new Date(), 30), "yyyy-MM-dd"),
      respond_by: format(addDays(new Date(), 7), "yyyy-MM-dd"),
      location: defaultLocation ?? "",
      signatory_name: user.full_name,
      signatory_title: "Head of Talent",
    },
  });
  const values = useWatch({ control });

  useEffect(() => {
    const list = templates.data;
    if (list?.length && values.template == null) {
      setValue("template", (list.find((t) => t.is_default) ?? list[0]).id);
    }
  }, [templates.data, values.template, setValue]);

  const template = templates.data?.find((t) => t.id === values.template);
  const templateBody = body ?? template?.body ?? "";

  const [preview, setPreview] = useState("");
  useEffect(() => {
    if (!open || !templateBody) return;
    const t = window.setTimeout(async () => {
      try {
        const res = await api.post("/hr/offers/preview/", {
          body: templateBody,
          application: applicationId,
          ctc: values.ctc || 0,
          location: values.location,
          signatory_name: values.signatory_name,
          signatory_title: values.signatory_title,
          joining_date: values.joining_date,
          respond_by: values.respond_by,
        });
        setPreview(res.body);
      } catch {
        /* Preview is best-effort. */
      }
    }, 350);
    return () => window.clearTimeout(t);
  }, [
    open,
    templateBody,
    applicationId,
    values.ctc,
    values.location,
    values.signatory_name,
    values.signatory_title,
    values.joining_date,
    values.respond_by,
  ]);

  const create = useMutation({
    mutationFn: (v) =>
      api.post("/hr/offers/", { ...v, application: applicationId, ...(body !== null ? { body } : {}) }),
    onSuccess: () => {
      toast.success("Offer drafted", { description: "Review it, then send it to the candidate." });
      qc.invalidateQueries({ queryKey: ["hr"] });
      onClose();
    },
    onError: (e) => applyServerErrors(e, setError),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={`Offer for ${candidateName}`}
      description="Fill in the terms. The letter updates as you type."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={create.isPending} onClick={handleSubmit((v) => create.mutate(v))}>
            Save draft
          </Button>
        </>
      }
    >
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="space-y-4">
          <Controller
            control={control}
            name="template"
            render={({ field }) => (
              <Select
                label="Template"
                value={field.value}
                onChange={(v) => {
                  field.onChange(v);
                  setBody(null);
                }}
                options={(templates.data ?? []).map((t) => ({
                  value: t.id,
                  label: t.name,
                  description: t.is_default ? "Default" : undefined,
                }))}
              />
            )}
          />
          <Input
            label="Annual CTC (INR)"
            type="number"
            inputMode="numeric"
            min={0}
            {...register("ctc")}
            error={errors.ctc?.message}
            hint={values.ctc ? money(values.ctc) : undefined}
            required
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Joining date"
              type="date"
              {...register("joining_date")}
              error={errors.joining_date?.message}
              required
            />
            <Input
              label="Respond by"
              type="date"
              {...register("respond_by")}
              error={errors.respond_by?.message}
              required
            />
          </div>
          <Input label="Work location" {...register("location")} error={errors.location?.message} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Signed by" {...register("signatory_name")} error={errors.signatory_name?.message} required />
            <Input
              label="Their title"
              {...register("signatory_title")}
              error={errors.signatory_title?.message}
              required
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setEditing((e) => !e);
              if (body === null) setBody(template?.body ?? "");
            }}
            className="flex items-center gap-2 text-[14px] font-medium text-accent hover:underline"
          >
            <PenLine className="size-4" />
            {editing ? "Hide letter text" : "Edit the letter for this candidate"}
          </button>
          {editing && (
            <Textarea
              label="Letter text"
              value={body ?? ""}
              onChange={(e) => setBody(e.target.value)}
              minRows={10}
              hint="Placeholders like {{ctc}} and {{joining_date}} are filled in automatically."
            />
          )}
        </div>

        <div className="rounded-2xl border border-hairline bg-surface-2 p-6 sm:p-8">
          <div className="mb-5 flex items-center gap-2 text-[12px] font-medium uppercase tracking-wide text-ink-3">
            <FileText className="size-3.5" /> Letter preview
          </div>
          {preview ? (
            <div className="whitespace-pre-wrap text-[14px] leading-6 text-ink">{preview}</div>
          ) : (
            <div className="space-y-2">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-3.5" />
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
