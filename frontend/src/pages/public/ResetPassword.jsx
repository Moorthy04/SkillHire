import { CheckCircle2 } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useSearchParams } from "react-router";

import { useTitle } from "@/components/domain";
import { AuthCard } from "@/components/layout/Layouts";
import { PasswordStrength } from "@/components/site/PasswordStrength";
import { Button, ButtonLink, Input } from "@/components/ui";
import { api } from "@/lib/api";
import { applyServerErrors } from "@/lib/forms";

export default function PublicResetPassword() {
  useTitle("Choose a new password");
  const [params] = useSearchParams();
  const uid = params.get("uid") ?? "";
  const token = params.get("token") ?? "";
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm();
  const password = watch("password") ?? "";

  if (!uid || !token) {
    return (
      <AuthCard title="This link isn't complete" subtitle="Open the link from your email again, or ask for a new one.">
        <ButtonLink to="/forgot-password" className="w-full">
          Request a new link
        </ButtonLink>
      </AuthCard>
    );
  }

  if (done) {
    return (
      <AuthCard title="Password updated">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="mx-auto grid size-16 place-items-center rounded-full bg-success-soft text-success"
        >
          <CheckCircle2 className="size-8" />
        </motion.div>
        <p className="mt-6 text-center text-[15px] text-ink-2">You can now sign in with your new password.</p>
        <ButtonLink to="/login" className="mt-8 w-full" size="lg">
          Sign in
        </ButtonLink>
      </AuthCard>
    );
  }

  const onSubmit = async (values) => {
    try {
      await api.post("/auth/password-reset/confirm/", { uid, token, password: values.password });
      setDone(true);
    } catch (error) {
      applyServerErrors(error, setError);
    }
  };

  return (
    <AuthCard title="Choose a new password" subtitle="Make it something you haven't used here before.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <Input
            label="New password"
            type="password"
            autoComplete="new-password"
            error={errors.password?.message}
            {...register("password", {
              required: "Choose a password.",
              minLength: { value: 8, message: "Use at least 8 characters." },
            })}
          />
          <PasswordStrength password={password} />
        </div>
        <Input
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          error={errors.confirm?.message}
          {...register("confirm", { validate: (v) => v === password || "The passwords don't match." })}
        />
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          Update password
        </Button>
      </form>
    </AuthCard>
  );
}
