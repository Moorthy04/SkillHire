import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { AtSign, Building2, Clock, ImagePlus, ShieldAlert, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { useTitle } from "@/components/domain";
import { Button, Card, FieldShell, Input, OrgLogo, PageHeader, Select, Skeleton, Textarea } from "@/components/ui";
import { api, toFormData } from "@/lib/api";
import { useAuth, useUser } from "@/lib/auth";
import { date } from "@/lib/format";
import { applyServerErrors } from "@/lib/forms";

const schema = z.object({
  name: z.string().min(2, "Enter your company's name."),
  website: z.string().refine((v) => !v || /^https?:\/\/.+\..+/.test(v), "Enter a full URL, like https://acme.com."),
  industry: z.string(),
  size: z.string(),
  registration_number: z.string(),
  hiring_email: z.string().refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email address."),
  about: z.string(),
  city: z.string(),
  state: z.string(),
  country: z.string(),
});

const SIZES = ["1-10", "11-50", "51-200", "201-500", "501-1000", "1001-5000", "5000+"].map((s) => ({
  value: s,
  label: `${s} people`,
}));

function VerificationCard({ company }) {
  const content = {
    verified: {
      icon: <ShieldCheck className="size-6" />,
      tone: "bg-success-soft text-success",
      title: "Verified company",
      body: `SkillHire verified ${company.name}${company.verified_at ? ` on ${date(company.verified_at)}` : ""}. Your jobs can go live.`,
    },
    pending: {
      icon: <Clock className="size-6" />,
      tone: "bg-warning-soft text-warning",
      title: "Verification in progress",
      body: "Our team is reviewing your details, usually within one working day. A registration number and website speed this up.",
    },
    rejected: {
      icon: <ShieldAlert className="size-6" />,
      tone: "bg-danger-soft text-danger",
      title: "Verification unsuccessful",
      body: "Update the details below and save. Saving resubmits your company for review.",
    },
  }[company.status];
  return (
    <Card className="p-6">
      <div className="flex items-start gap-4">
        <span className={clsx("grid size-12 shrink-0 place-items-center rounded-2xl", content.tone)}>
          {content.icon}
        </span>
        <div>
          <h3 className="text-title-3">{content.title}</h3>
          <p className="mt-1 text-[14px] text-ink-2">{content.body}</p>
        </div>
      </div>
      {company.status === "rejected" && company.rejection_reason && (
        <div className="mt-4 rounded-xl bg-danger-soft px-4 py-3 text-[14px] text-danger">
          <span className="font-semibold">Reason: </span>
          {company.rejection_reason}
        </div>
      )}
      <dl className="mt-5 space-y-3 border-t border-hairline pt-5 text-[14px]">
        <div className="flex items-center justify-between gap-3">
          <dt className="flex items-center gap-2 text-ink-2">
            <AtSign className="size-4" />
            Email domain
          </dt>
          <dd className="font-medium">@{company.domain}</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="flex items-center gap-2 text-ink-2">
            <Building2 className="size-4" />
            Team
          </dt>
          <dd className="font-medium">
            {company.member_count} {company.member_count === 1 ? "member" : "members"}
          </dd>
        </div>
      </dl>
    </Card>
  );
}

export default function HrCompanySettings() {
  useTitle("Company");
  const user = useUser();
  const { refresh } = useAuth();
  const qc = useQueryClient();
  const isOwner = user.company?.member_role === "owner";
  const fileInput = useRef(null);
  const [logo, setLogo] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);

  const { data: company, isPending } = useQuery({ queryKey: ["hr", "company"], queryFn: () => api.get("/company/") });
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (company) {
      reset({
        name: company.name,
        website: company.website,
        industry: company.industry,
        size: company.size,
        registration_number: company.registration_number,
        hiring_email: company.hiring_email ?? "",
        about: company.about,
        city: company.city,
        state: company.state,
        country: company.country,
      });
    }
  }, [company, reset]);

  useEffect(() => {
    if (!logo) return setLogoPreview(null);
    const url = URL.createObjectURL(logo);
    setLogoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [logo]);

  const save = useMutation({
    mutationFn: (v) => api.patch("/company/", logo ? toFormData({ ...v, logo }) : v),
    onSuccess: (c) => {
      toast.success(
        c.status === "pending" && company?.status === "rejected"
          ? "Saved and resubmitted for verification"
          : "Company details saved",
      );
      setLogo(null);
      qc.setQueryData(["hr", "company"], c);
      refresh();
    },
    onError: (e) => applyServerErrors(e, setError),
  });

  if (isPending || !company) return <CompanySettingsSkeleton />;

  return (
    <>
      <PageHeader title="Company" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="p-6 sm:p-8">
          <form onSubmit={handleSubmit((v) => save.mutate(v))}>
            <fieldset disabled={!isOwner} className="space-y-5">
              <div className="flex items-center gap-5">
                <OrgLogo name={company.name} src={logoPreview ?? company.logo} size={72} />
                <div>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<ImagePlus className="size-4" />}
                    onClick={() => fileInput.current?.click()}
                    disabled={!isOwner}
                  >
                    {company.logo || logo ? "Change logo" : "Upload logo"}
                  </Button>
                  <p className="mt-1.5 text-[12px] text-ink-3">Square PNG or JPG, at least 256 × 256.</p>
                  <input
                    ref={fileInput}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => setLogo(e.target.files?.[0] ?? null)}
                  />
                </div>
              </div>

              <Input label="Company name" {...register("name")} error={errors.name?.message} required />
              <div className="grid gap-5 sm:grid-cols-2">
                <Input
                  label="Website"
                  type="url"
                  placeholder="https://"
                  {...register("website")}
                  error={errors.website?.message}
                />
                <Input label="Industry" {...register("industry")} error={errors.industry?.message} />
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <Controller
                  control={control}
                  name="size"
                  render={({ field }) => (
                    <Select
                      label="Company size"
                      value={field.value}
                      onChange={field.onChange}
                      options={SIZES}
                      disabled={!isOwner}
                    />
                  )}
                />
                <Input
                  label="Registration number"
                  hint="CIN, GSTIN or equivalent — helps verification."
                  {...register("registration_number")}
                  error={errors.registration_number?.message}
                />
              </div>
              <Textarea
                label="About the company"
                {...register("about")}
                minRows={5}
                error={errors.about?.message}
                hint="Shown on every job you post."
              />
              <Input
                label="Candidate replies go to"
                type="email"
                placeholder={`careers@${company.domain}`}
                hint="Optional. Emails to candidates come from SkillHire; when they hit reply, it goes here. Leave empty to send replies to the recruiter who handled them."
                {...register("hiring_email")}
                error={errors.hiring_email?.message}
              />
              <div className="grid gap-5 sm:grid-cols-3">
                <Input label="City" {...register("city")} />
                <Input label="State" {...register("state")} />
                <Input label="Country" {...register("country")} />
              </div>
            </fieldset>
            <div className="mt-8 flex items-center justify-end gap-3 border-t border-hairline pt-5">
              {!isOwner && (
                <span className="mr-auto text-[13px] text-ink-2">Only the company owner can edit these details.</span>
              )}
              {isOwner && (
                <Button type="submit" loading={save.isPending} disabled={!isDirty && !logo}>
                  {company.status === "rejected" ? "Save and resubmit" : "Save changes"}
                </Button>
              )}
            </div>
          </form>
        </Card>
        <div className="space-y-6">
          <VerificationCard company={company} />
        </div>
      </div>
    </>
  );
}

/** A real outlined field with its real label and hint, and a shimmer where the saved value will be. */
function FieldSkeleton({ label, width = "w-32", lines = 0, hint }) {
  return (
    <FieldShell label={label} floated multiline={lines > 0} hint={hint}>
      {lines > 0 ? (
        <div className="flex-1 space-y-2.5 px-4 pt-5 pb-4">
          {Array.from({ length: lines }, (_, i) => (
            <Skeleton key={i} className={i === lines - 1 ? "h-3.5 w-1/2 !rounded-full" : "h-3.5 w-full !rounded-full"} />
          ))}
        </div>
      ) : (
        <div className="flex-1 px-4">
          <Skeleton className={`h-3.5 ${width} !rounded-full`} />
        </div>
      )}
    </FieldShell>
  );
}

/** The company form before it arrives: the real headings, labels and hints, with the company's own details shimmering. */
function CompanySettingsSkeleton() {
  return (
    <div role="status" aria-label="Loading">
      <PageHeader title="Company" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="p-6 sm:p-8">
          <div className="space-y-5">
            <div className="flex items-center gap-5">
              <Skeleton className="size-[72px] shrink-0 !rounded-[22%]" />
              <div>
                <Skeleton className="h-8 w-32 !rounded-full" />
                <p className="mt-1.5 text-[12px] text-ink-3">Square PNG or JPG, at least 256 × 256.</p>
              </div>
            </div>
            <FieldSkeleton label="Company name" width="w-40" />
            <div className="grid gap-5 sm:grid-cols-2">
              <FieldSkeleton label="Website" width="w-36" />
              <FieldSkeleton label="Industry" width="w-28" />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <FieldSkeleton label="Company size" width="w-20" />
              <FieldSkeleton
                label="Registration number"
                width="w-36"
                hint="CIN, GSTIN or equivalent — helps verification."
              />
            </div>
            <FieldSkeleton label="About the company" lines={4} hint="Shown on every job you post." />
            <div className="grid gap-5 sm:grid-cols-3">
              <FieldSkeleton label="City" width="w-20" />
              <FieldSkeleton label="State" width="w-24" />
              <FieldSkeleton label="Country" width="w-16" />
            </div>
          </div>
          <div className="mt-8 flex justify-end border-t border-hairline pt-5">
            <Skeleton className="h-10 w-36 !rounded-full" />
          </div>
        </Card>
        <div className="space-y-6">
          <Card className="p-6">
            <div className="flex items-start gap-4">
              <Skeleton className="size-12 shrink-0 !rounded-2xl" />
              <div className="min-w-0 flex-1">
                <Skeleton className="h-6 w-24 !rounded-lg" />
                <Skeleton className="mt-2 h-3.5 w-full !rounded-full" />
                <Skeleton className="mt-1.5 h-3.5 w-2/3 !rounded-full" />
              </div>
            </div>
            <dl className="mt-5 space-y-3 border-t border-hairline pt-5 text-[14px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-ink-2">
                  <AtSign className="size-4" />
                  Email domain
                </dt>
                <Skeleton className="h-3.5 w-28 !rounded-full" />
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-ink-2">
                  <Building2 className="size-4" />
                  Team
                </dt>
                <Skeleton className="h-3.5 w-20 !rounded-full" />
              </div>
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}
