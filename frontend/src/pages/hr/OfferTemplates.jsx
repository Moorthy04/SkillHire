import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { ArrowLeft, FileText, Plus, Star, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";

import { useTitle } from "@/components/domain";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Skeleton,
  Switch,
  Textarea,
  useConfirm,
} from "@/components/ui";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useUser } from "@/lib/auth";
import { ago } from "@/lib/format";

const SAMPLE = {
  candidate_name: "Priya Raman",
  job_title: "Software Engineer",
  ctc: "INR 12,00,000",
  location: "Bengaluru",
  joining_date: "1 March 2027",
  respond_by: "15 February 2027",
  signatory_title: "Head of Talent",
};

const LABEL = {
  candidate_name: "Candidate",
  job_title: "Job title",
  company_name: "Company",
  ctc: "CTC",
  location: "Location",
  joining_date: "Joining date",
  respond_by: "Respond by",
  signatory_name: "Signed by",
  signatory_title: "Signer title",
};

const STARTER = `Dear {{candidate_name}},

We're delighted to offer you the role of {{job_title}} at {{company_name}}, with an annual CTC of {{ctc}}.

You'll be based in {{location}} and we'd love you to join on {{joining_date}}. Please accept by {{respond_by}}.

Warm regards,
{{signatory_name}}
{{signatory_title}}`;

export default function HrOfferTemplates() {
  useTitle("Offer templates");
  const user = useUser();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const body = useRef(null);
  const [draft, setDraft] = useState(null);
  const [nameError, setNameError] = useState();

  const { data: templates, isPending } = useQuery({
    queryKey: ["hr", "offer-templates"],
    queryFn: () => api.get("/hr/offer-templates/"),
  });

  useEffect(() => {
    if (!draft && templates?.length) {
      const t = templates[0];
      setDraft({ id: t.id, name: t.name, body: t.body, is_default: t.is_default });
    }
  }, [templates, draft]);

  const placeholders = templates?.[0]?.placeholders ?? Object.keys(LABEL);
  const sample = { ...SAMPLE, company_name: user.company?.name ?? "Your company", signatory_name: user.full_name };
  const preview = (draft?.body ?? "").replace(/{{\s*(\w+)\s*}}/g, (m, k) => sample[k] ?? m);
  const saved = templates?.find((t) => t.id === draft?.id);
  const dirty =
    !!draft &&
    (!saved || saved.name !== draft.name || saved.body !== draft.body || saved.is_default !== draft.is_default);

  const save = useMutation({
    mutationFn: (d) => {
      const payload = { name: d.name, body: d.body, is_default: d.is_default };
      return d.id ? api.patch(`/hr/offer-templates/${d.id}/`, payload) : api.post("/hr/offer-templates/", payload);
    },
    onSuccess: (t) => {
      toast.success("Template saved");
      setNameError(undefined);
      setDraft({ id: t.id, name: t.name, body: t.body, is_default: t.is_default });
      qc.invalidateQueries({ queryKey: ["hr", "offer-templates"] });
    },
    onError: (e) => {
      if (e instanceof ApiError) setNameError(e.fieldError("name"));
      toast.error(errorMessage(e));
    },
  });

  const remove = useMutation({
    mutationFn: (id) => api.delete(`/hr/offer-templates/${id}/`),
    onSuccess: () => {
      toast.success("Template deleted");
      setDraft(null);
      qc.invalidateQueries({ queryKey: ["hr", "offer-templates"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const insert = (key) => {
    if (!draft) return;
    const el = body.current;
    const token = `{{${key}}}`;
    const start = el?.selectionStart ?? draft.body.length;
    const end = el?.selectionEnd ?? draft.body.length;
    const next = draft.body.slice(0, start) + token + draft.body.slice(end);
    setDraft({ ...draft, body: next });
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const choose = async (t) => {
    if (dirty && !(await confirm({ title: "Discard unsaved changes?", confirm: "Discard", danger: true }))) return;
    setNameError(undefined);
    setDraft(
      t
        ? { id: t.id, name: t.name, body: t.body, is_default: t.is_default }
        : { id: null, name: "New template", body: STARTER, is_default: false },
    );
  };

  return (
    <>
      <Link to="/hr/offers" className="mb-5 inline-flex items-center gap-1.5 text-[14px] text-ink-2 hover:text-ink">
        <ArrowLeft className="size-4" />
        Offers
      </Link>
      <PageHeader
        title="Offer letter templates"
        subtitle="Write the letter once. Placeholders fill in each candidate's details when you make an offer."
        actions={
          <Button icon={<Plus className="size-4" />} onClick={() => choose(null)}>
            New template
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <Card className="h-fit p-2">
          {isPending ? (
            <div className="space-y-2 p-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-12" />
              ))}
            </div>
          ) : (
            <ul>
              {templates?.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => choose(t)}
                    className={clsx(
                      "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                      draft?.id === t.id ? "bg-accent-soft" : "hover:bg-fill",
                    )}
                  >
                    <FileText className={clsx("size-4 shrink-0", draft?.id === t.id ? "text-accent" : "text-ink-3")} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium">{t.name}</span>
                      <span className="block text-[12px] text-ink-3">Edited {ago(t.updated_at)}</span>
                    </span>
                    {t.is_default && <Star className="size-3.5 fill-warning text-warning" />}
                  </button>
                </li>
              ))}
              {draft && draft.id === null && (
                <li className="flex items-center gap-3 rounded-xl bg-accent-soft px-3 py-2.5 text-[14px] font-medium">
                  <FileText className="size-4 text-accent" />
                  {draft.name || "Untitled"}
                </li>
              )}
            </ul>
          )}
        </Card>

        {!draft ? (
          <Card>
            <EmptyState title="Pick a template" body="Or create a new one." />
          </Card>
        ) : (
          <div className="grid gap-6 xl:grid-cols-2">
            <Card className="space-y-4 p-6">
              <Input
                label="Template name"
                value={draft.name}
                error={nameError}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
              <div>
                <div className="mb-2 text-[13px] font-medium text-ink-2">Insert a placeholder</div>
                <div className="flex flex-wrap gap-1.5">
                  {placeholders.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => insert(p)}
                      className="rounded-full bg-accent-soft px-3 py-1 text-[13px] font-medium text-accent transition-transform hover:brightness-95 active:scale-95"
                    >
                      {LABEL[p] ?? p}
                    </button>
                  ))}
                </div>
              </div>
              <Textarea
                ref={body}
                label="Letter"
                value={draft.body}
                onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                minRows={14}
                className="font-mono !text-[14px]"
              />
              <Switch
                checked={draft.is_default}
                onChange={(v) => setDraft({ ...draft, is_default: v })}
                label="Default template"
                description="Used when you create an offer without picking one."
              />
              <div className="flex items-center justify-between gap-2 border-t border-hairline pt-4">
                {draft.id ? (
                  <Button
                    variant="ghost"
                    className="text-danger"
                    icon={<Trash2 className="size-4" />}
                    loading={remove.isPending}
                    onClick={async () => {
                      if (
                        await confirm({
                          title: `Delete “${draft.name}”?`,
                          body: "Offers already made with it aren't affected.",
                          confirm: "Delete",
                          danger: true,
                        })
                      )
                        remove.mutate(draft.id);
                    }}
                  >
                    Delete
                  </Button>
                ) : (
                  <span />
                )}
                <Button
                  loading={save.isPending}
                  disabled={!dirty || !draft.name.trim() || !draft.body.trim()}
                  onClick={() => save.mutate(draft)}
                >
                  Save template
                </Button>
              </div>
            </Card>

            <Card className="h-fit p-8">
              <div className="mb-6 flex items-center justify-between">
                <span className="text-[12px] font-medium uppercase tracking-wide text-ink-3">
                  Preview with sample details
                </span>
                {draft.is_default && <Badge tone="warning">Default</Badge>}
              </div>
              <div className="text-[18px] font-semibold tracking-[-0.02em]">{sample.company_name}</div>
              <div className="mb-6 mt-1 h-px bg-hairline" />
              <div className="text-[15px] font-semibold text-accent">Offer of Employment</div>
              <div className="mt-4 whitespace-pre-wrap text-[14px] leading-6">{preview}</div>
            </Card>
          </div>
        )}
      </div>
    </>
  );
}
