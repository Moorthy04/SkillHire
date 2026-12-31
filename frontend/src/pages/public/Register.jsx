import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { ArrowLeft, ArrowRight, Building2, Check, UserRound } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";

import { useTitle } from "@/components/domain";
import { AuthCard } from "@/components/layout/Layouts";
import { PasswordStrength } from "@/components/site/PasswordStrength";
import { Button, buttonClass, Input, Select } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { HOME, useAuth } from "@/lib/auth";
import { nestedError } from "@/lib/forms";

const ROLES = [
  {
    value: "candidate",
    title: "I'm looking for a job",
    body: "Apply and take every round here.",
    icon: <UserRound />,
  },
  {
    value: "hr",
    title: "I'm hiring",
    body: "Post jobs and run your hiring.",
    icon: <Building2 />,
  },
];

const SIZES = ["1-10", "11-50", "51-200", "201-500", "501-1000", "1000+"].map((s) => ({
  value: s,
  label: `${s} employees`,
}));

const COMPANY_FIELDS = ["name", "website", "industry", "size", "registration_number", "city"];
const TOP_FIELDS = ["first_name", "last_name", "email", "phone", "password", "invite_token"];

function RoleCard({ role, selected, onSelect }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={clsx(
        "relative flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition-[border-color,background-color,box-shadow] duration-200 focus-ring",
        selected ? "border-accent bg-accent-soft/60 shadow-[0_0_0_1px_var(--accent)]" : "border-hairline hover:bg-fill",
      )}
    >
      <span
        className={clsx(
          "grid size-11 shrink-0 place-items-center rounded-xl [&>svg]:size-5",
          selected ? "bg-accent text-white" : "bg-fill text-ink-2",
        )}
      >
        {role.icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">{role.title}</span>
        <span className="block text-[13px] text-ink-2">{role.body}</span>
      </span>
      <span
        className={clsx(
          "grid size-6 shrink-0 place-items-center rounded-full border-[1.5px] transition-colors",
          selected ? "border-accent bg-accent text-white" : "border-field/60",
        )}
      >
        {selected && <Check className="size-3.5" strokeWidth={3} />}
      </span>
    </button>
  );
}

function SectionTitle({ children }) {
  return <h2 className="pt-2 text-[13px] font-semibold uppercase tracking-[0.06em] text-ink-3">{children}</h2>;
}

export default function PublicRegister() {
  useTitle("Create account");
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { register: signUp } = useAuth();
  const inviteToken = params.get("invite") ?? "";
  const presetRole = params.get("role");
  const validPreset = presetRole && ROLES.some((r) => r.value === presetRole) ? presetRole : null;
  const [role, setRole] = useState(inviteToken ? "hr" : validPreset);
  const [step, setStep] = useState(inviteToken || validPreset ? "details" : "role");

  const invite = useQuery({
    queryKey: ["site", "invite", inviteToken],
    queryFn: () => api.get(`/auth/invites/${inviteToken}/`),
    enabled: !!inviteToken,
    retry: false,
  });

  const {
    register,
    handleSubmit,
    control,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    values: invite.data ? { email: invite.data.email } : undefined,
    resetOptions: { keepDirtyValues: true },
  });
  const password = watch("password") ?? "";

  if (inviteToken && invite.isPending) return <InviteSkeleton />;

  const onSubmit = async (values) => {
    if (!role) return;
    const payload = {
      role,
      first_name: values.first_name.trim(),
      last_name: values.last_name?.trim() ?? "",
      email: values.email.trim(),
      phone: values.phone?.trim() ?? "",
      password: values.password,
    };
    if (inviteToken) payload.invite_token = inviteToken;
    else if (role === "hr") payload.company = values.company;

    try {
      const user = await signUp(payload);
      toast.success(`Welcome to SkillHire, ${user.first_name}!`, {
        description: user.is_email_verified ? undefined : `We sent a confirmation link to ${user.email}.`,
      });
      const next = params.get("next");
      navigate(next && next.startsWith("/") ? next : HOME[user.role], { replace: true });
    } catch (error) {
      if (!(error instanceof ApiError)) {
        toast.error("Something went wrong. Please try again.");
        return;
      }
      let placed = false;
      for (const field of TOP_FIELDS) {
        const message = error.fieldError(field);
        if (message && field !== "invite_token") {
          setError(field, { message });
          placed = true;
        }
      }
      for (const field of COMPANY_FIELDS) {
        const message = nestedError(error, "company", field);
        if (message) {
          setError(`company.${field}`, { message });
          placed = true;
        }
      }
      if (!placed) toast.error(error.fieldError("invite_token") ?? error.message);
    }
  };

  if (step === "role" || !role) {
    return (
      <AuthCard title="Create account">
        <div className="space-y-3">
          {ROLES.map((r) => (
            <RoleCard key={r.value} role={r} selected={role === r.value} onSelect={() => setRole(r.value)} />
          ))}
        </div>
        <Button
          size="lg"
          className="mt-8 w-full"
          disabled={!role}
          onClick={() => setStep("details")}
          iconRight={<ArrowRight className="size-[18px]" />}
        >
          Continue
        </Button>
        <p className="mt-8 text-center text-[14px]">
          <Link to="/login" className="text-accent hover:underline">
            Already have an account? Sign in
          </Link>
        </p>
      </AuthCard>
    );
  }

  const inviteError = inviteToken && invite.isError;

  return (
    <AuthCard
      wide={!inviteToken && role !== "candidate"}
      title={inviteToken && invite.data ? `Join ${invite.data.company}` : role === "hr" ? "Start hiring" : "Create account"}
    >
      {inviteError ? (
        <div className="rounded-2xl bg-danger-soft px-4 py-3 text-[14px] text-danger">
          {invite.error instanceof ApiError ? invite.error.message : "This invitation can't be used."}
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <AnimatePresence mode="wait">
            <motion.div
              key={role}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              <SectionTitle>About you</SectionTitle>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="First name"
                  autoComplete="given-name"
                  required
                  error={errors.first_name?.message}
                  {...register("first_name", { required: "Enter your first name." })}
                />
                <Input
                  label="Last name"
                  autoComplete="family-name"
                  error={errors.last_name?.message}
                  {...register("last_name")}
                />
              </div>
              <Input
                label={role === "hr" ? "Work email" : "Email"}
                type="email"
                autoComplete="email"
                required
                readOnly={!!inviteToken}
                hint={
                  inviteToken
                    ? "Invitations are tied to this email."
                    : role === "hr"
                      ? "Use your official company email — it's how we verify your company."
                      : undefined
                }
                error={errors.email?.message}
                {...register("email", {
                  required: "Enter your email.",
                  pattern: { value: /\S+@\S+\.\S+/, message: "Enter a valid email." },
                })}
              />
              <Input
                label="Phone"
                type="tel"
                autoComplete="tel"
                error={errors.phone?.message}
                {...register("phone")}
              />
              <div>
                <Input
                  label="Password"
                  type="password"
                  autoComplete="new-password"
                  required
                  error={errors.password?.message}
                  {...register("password", {
                    required: "Choose a password.",
                    minLength: { value: 8, message: "Use at least 8 characters." },
                  })}
                />
                <PasswordStrength password={password} />
              </div>
              <Input
                label="Confirm password"
                type="password"
                autoComplete="new-password"
                required
                error={errors.confirm?.message}
                {...register("confirm", {
                  required: "Type your password again.",
                  validate: (v) => v === password || "The passwords don't match.",
                })}
              />

              {role === "hr" && !inviteToken && (
                <>
                  <SectionTitle>Your company</SectionTitle>
                  <Input
                    label="Company name"
                    required
                    error={errors.company?.name?.message}
                    {...register("company.name", { required: "Enter your company's name." })}
                  />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label="Website"
                      type="url"
                      placeholder="https://"
                      error={errors.company?.website?.message}
                      {...register("company.website")}
                    />
                    <Input
                      label="Industry"
                      error={errors.company?.industry?.message}
                      {...register("company.industry")}
                    />
                    <Controller
                      control={control}
                      name="company.size"
                      render={({ field }) => (
                        <Select
                          label="Company size"
                          value={field.value}
                          onChange={field.onChange}
                          options={SIZES}
                          error={errors.company?.size?.message}
                        />
                      )}
                    />
                    <Input label="City" error={errors.company?.city?.message} {...register("company.city")} />
                  </div>
                  <Input
                    label="Registration number"
                    hint="CIN, GSTIN or your company registration number. It speeds up verification."
                    error={errors.company?.registration_number?.message}
                    {...register("company.registration_number")}
                  />
                </>
              )}
            </motion.div>
          </AnimatePresence>

          <p className="mt-6 text-[12px] leading-5 text-ink-2">
            By continuing, you agree to webcam and microphone checks during proctored tests.
          </p>
          <div className="mt-6 flex items-center gap-3">
            {!inviteToken && (
              <Button
                variant="secondary"
                size="lg"
                onClick={() => setStep("role")}
                icon={<ArrowLeft className="size-4" />}
              >
                Back
              </Button>
            )}
            <Button type="submit" size="lg" className="flex-1" loading={isSubmitting}>
              Create account
            </Button>
          </div>
        </form>
      )}
      <p className="mt-8 text-center text-[14px]">
        <Link to="/login" className="text-accent hover:underline">
          Already have an account? Sign in
        </Link>
      </p>
    </AuthCard>
  );
}

/**
 * The invitation form while the invitation loads: the real form with every label in place. Only the company in
 * the title and the invited email are still to come.
 */
function InviteSkeleton() {
  const field = { value: "", readOnly: true, tabIndex: -1 };
  return (
    <AuthCard
      title={
        <span role="status" aria-label="Loading" className="skeleton inline-block h-[25px] w-56 align-middle !rounded-xl" />
      }
    >
      <div className="space-y-4">
        <SectionTitle>About you</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="First name" {...field} />
          <Input label="Last name" {...field} />
        </div>
        <Input label="Work email" type="email" hint="Invitations are tied to this email." {...field} />
        <Input label="Phone" type="tel" {...field} />
        <div>
          <Input label="Password" type="password" {...field} />
          <PasswordStrength password="" />
        </div>
        <Input label="Confirm password" type="password" {...field} />
      </div>
      <p className="mt-6 text-[12px] leading-5 text-ink-2">
        By continuing, you agree to webcam and microphone checks during proctored tests.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <span aria-hidden className={buttonClass("primary", "lg", "pointer-events-none flex-1 opacity-40")}>
          Create account
        </span>
      </div>
      <p className="mt-8 text-center text-[14px]">
        <Link to="/login" className="text-accent hover:underline">
          Already have an account? Sign in
        </Link>
      </p>
    </AuthCard>
  );
}
