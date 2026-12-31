import { CheckCircle2, XCircle } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";

import { useTitle } from "@/components/domain";
import { AuthCard } from "@/components/layout/Layouts";
import { ButtonLink, Skeleton } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { HOME, useAuth } from "@/lib/auth";

export default function PublicVerifyEmail() {
  useTitle("Confirm email");
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const { user, refresh } = useAuth();
  const [state, setState] = useState({ status: "loading" });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!token) {
      setState({ status: "error", message: "This link is missing its token. Open it from your email again." });
      return;
    }
    api
      .post("/auth/verify-email/", { token })
      .then(() => {
        setState({ status: "ok" });
        refresh();
      })
      .catch((e) => setState({ status: "error", message: errorMessage(e) }));
  }, [token, refresh]);

  const next = user ? HOME[user.role] : "/login";

  if (state.status === "loading") {
    return (
      <AuthCard title={<span className="text-shimmer">Confirming your email</span>}>
        <div role="status" aria-label="Confirming your email" className="space-y-6">
          <Skeleton className="mx-auto size-16 !rounded-full" />
          <Skeleton className="h-12 !rounded-full" />
        </div>
      </AuthCard>
    );
  }

  const ok = state.status === "ok";
  return (
    <AuthCard
      title={ok ? "Email confirmed" : "We couldn't confirm that link"}
      subtitle={ok ? "Thanks — your account is fully set up." : state.message}
    >
      <motion.div
        initial={{ scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 18 }}
        className={`mx-auto grid size-16 place-items-center rounded-full ${ok ? "bg-success-soft text-success" : "bg-danger-soft text-danger"}`}
      >
        {ok ? <CheckCircle2 className="size-8" /> : <XCircle className="size-8" />}
      </motion.div>
      <ButtonLink to={next} size="lg" className="mt-8 w-full">
        {user ? "Continue to SkillHire" : "Sign in"}
      </ButtonLink>
      {!ok && user && (
        <p className="mt-4 text-center text-[13px] text-ink-2">
          You can send a fresh link from the banner at the top of your dashboard.
        </p>
      )}
    </AuthCard>
  );
}
