import { ArrowRight, Lock, Mail } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router";

import { useTitle } from "@/components/domain";
import { AuthCard } from "@/components/layout/Layouts";
import { Button, Input } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { HOME, useAuth } from "@/lib/auth";
import { applyServerErrors } from "@/lib/forms";

export default function PublicLogin() {
  useTitle("Sign in");
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm();

  const onSubmit = async (values) => {
    try {
      const user = await login(values.email.trim(), values.password);
      const next = params.get("next");
      navigate(next && next.startsWith("/") ? next : HOME[user.role], { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setError("password", { message: "That email and password don't match. Try again." });
      } else {
        applyServerErrors(error, setError);
      }
    }
  };

  return (
    <AuthCard title="Sign in to SkillHire" subtitle="Welcome back. Pick up where you left off.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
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
        <Input
          label="Password"
          type="password"
          autoComplete="current-password"
          leading={<Lock className="size-[18px]" />}
          error={errors.password?.message}
          {...register("password", { required: "Enter your password." })}
        />
        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-[14px] font-medium text-accent hover:underline">
            Forgot password?
          </Link>
        </div>
        <Button
          type="submit"
          size="lg"
          className="w-full"
          loading={isSubmitting}
          iconRight={<ArrowRight className="size-[18px]" />}
        >
          Sign in
        </Button>
      </form>
      <p className="mt-8 text-center text-[14px] text-ink-2">
        New to SkillHire?{" "}
        <Link
          to={`/register${params.get("next") ? `?next=${encodeURIComponent(params.get("next"))}` : ""}`}
          className="font-medium text-accent hover:underline"
        >
          Create an account
        </Link>
      </p>
    </AuthCard>
  );
}
