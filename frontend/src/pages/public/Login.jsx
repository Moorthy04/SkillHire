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

  const next = params.get("next");
  return (
    <AuthCard title="Sign in">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5" noValidate>
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          autoFocus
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
          error={errors.password?.message}
          {...register("password", { required: "Enter your password." })}
        />
        <Button type="submit" size="lg" className="!mt-6 w-full" loading={isSubmitting}>
          Continue
        </Button>
      </form>
      <div className="mt-8 flex flex-col items-center gap-3 text-[14px]">
        <Link to="/forgot-password" className="text-accent hover:underline">
          Forgot password?
        </Link>
        <Link
          to={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`}
          className="text-accent hover:underline"
        >
          Create an account
        </Link>
      </div>
    </AuthCard>
  );
}
