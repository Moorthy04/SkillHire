import { ArrowLeft, Mail, MailCheck } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router";

import { useTitle } from "@/components/domain";
import { AuthCard } from "@/components/layout/Layouts";
import { Button, ButtonLink, Input } from "@/components/ui";
import { api } from "@/lib/api";
import { applyServerErrors } from "@/lib/forms";

export default function PublicForgotPassword() {
  useTitle("Reset password");
  const [sentTo, setSentTo] = useState(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm();

  const onSubmit = async ({ email }) => {
    try {
      await api.post("/auth/password-reset/", { email: email.trim() });
      setSentTo(email.trim());
    } catch (error) {
      applyServerErrors(error, setError);
    }
  };

  if (sentTo) {
    return (
      <AuthCard title="Check your inbox">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="mx-auto grid size-16 place-items-center rounded-full bg-accent-soft text-accent"
        >
          <MailCheck className="size-7" />
        </motion.div>
        <p className="mt-6 text-center text-[15px] text-ink-2">
          If <b className="text-ink">{sentTo}</b> has a SkillHire account, a link to choose a new password is on its
          way. It works for a few hours.
        </p>
        <ButtonLink to="/login" variant="secondary" className="mt-8 w-full" icon={<ArrowLeft className="size-4" />}>
          Back to sign in
        </ButtonLink>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Forgot your password?" subtitle="Enter your email and we'll send you a link to choose a new one.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          leading={<Mail className="size-[18px]" />}
          error={errors.email?.message}
          {...register("email", {
            required: "Enter your email.",
            pattern: { value: /\S+@\S+\.\S+/, message: "Enter a valid email." },
          })}
        />
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          Send reset link
        </Button>
      </form>
      <p className="mt-8 text-center text-[14px]">
        <Link to="/login" className="font-medium text-accent hover:underline">
          Back to sign in
        </Link>
      </p>
    </AuthCard>
  );
}
