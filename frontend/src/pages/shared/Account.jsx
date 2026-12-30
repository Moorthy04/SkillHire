import { useQueryClient } from "@tanstack/react-query";
import { Camera, KeyRound, Mail, Phone } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { useTitle } from "@/components/domain";
import { PasswordStrength } from "@/components/site/PasswordStrength";
import { Avatar, Badge, Button, Card, CardHeader, Input, PageHeader } from "@/components/ui";
import { api, toFormData } from "@/lib/api";
import { useAuth, useUser } from "@/lib/auth";
import { date } from "@/lib/format";
import { applyServerErrors } from "@/lib/forms";

function ProfileCard({ user }) {
  const qc = useQueryClient();
  const { refresh } = useAuth();
  const [avatar, setAvatar] = useState(null);
  const file = useRef(null);
  const preview = useMemo(() => (avatar ? URL.createObjectURL(avatar) : null), [avatar]);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({
    defaultValues: { first_name: user.first_name, last_name: user.last_name, phone: user.phone },
  });

  const onSubmit = async (values) => {
    try {
      const updated = await api.patch("/auth/me/", toFormData({ ...values, avatar: avatar ?? undefined }));
      qc.setQueryData(["me"], updated);
      reset({ first_name: updated.first_name, last_name: updated.last_name, phone: updated.phone });
      setAvatar(null);
      refresh();
      toast.success("Your details are saved");
    } catch (error) {
      applyServerErrors(error, setError);
    }
  };

  return (
    <Card>
      <CardHeader title="Personal details" subtitle="How you appear to others on SkillHire." />
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 px-6 pb-6" noValidate>
        <div className="flex items-center gap-5 pb-2">
          <button
            type="button"
            onClick={() => file.current?.click()}
            className="group relative rounded-full focus-ring"
            aria-label="Change photo"
          >
            <Avatar name={user.full_name} src={preview ?? user.avatar} size={72} />
            <span className="absolute inset-0 grid place-items-center rounded-full bg-black/40 text-white opacity-0 transition-opacity group-hover:opacity-100">
              <Camera className="size-5" />
            </span>
          </button>
          <div>
            <div className="text-[17px] font-semibold">{user.full_name}</div>
            <div className="text-[13px] text-ink-2">Member since {date(user.date_joined, "MMMM yyyy")}</div>
            <button
              type="button"
              onClick={() => file.current?.click()}
              className="mt-1 text-[13px] font-medium text-accent hover:underline"
            >
              {avatar ? "Choose a different photo" : "Change photo"}
            </button>
          </div>
          <input
            ref={file}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => setAvatar(e.target.files?.[0] ?? null)}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="First name"
            required
            error={errors.first_name?.message}
            {...register("first_name", { required: "Enter your first name." })}
          />
          <Input label="Last name" error={errors.last_name?.message} {...register("last_name")} />
        </div>
        <Input
          label="Email"
          value={user.email}
          readOnly
          leading={<Mail className="size-[18px]" />}
          trailing={
            <Badge tone={user.is_email_verified ? "success" : "warning"} className="mr-2">
              {user.is_email_verified ? "Confirmed" : "Unconfirmed"}
            </Badge>
          }
          hint="Your email is your sign-in and can't be changed here."
        />
        <Input
          label="Phone"
          type="tel"
          leading={<Phone className="size-[18px]" />}
          error={errors.phone?.message}
          {...register("phone")}
        />
        <div className="flex justify-end pt-2">
          <Button type="submit" loading={isSubmitting} disabled={!isDirty && !avatar}>
            Save changes
          </Button>
        </div>
      </form>
    </Card>
  );
}

function PasswordCard() {
  const {
    register,
    handleSubmit,
    watch,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm();
  const next = watch("new_password") ?? "";

  const onSubmit = async (values) => {
    try {
      await api.post("/auth/change-password/", {
        current_password: values.current_password,
        new_password: values.new_password,
      });
      reset({ current_password: "", new_password: "", confirm: "" });
      toast.success("Password updated");
    } catch (error) {
      applyServerErrors(error, setError);
    }
  };

  return (
    <Card>
      <CardHeader title="Password" subtitle="Use a long password you don't use anywhere else." />
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 px-6 pb-6" noValidate>
        <Input
          label="Current password"
          type="password"
          autoComplete="current-password"
          leading={<KeyRound className="size-[18px]" />}
          error={errors.current_password?.message}
          {...register("current_password", { required: "Enter your current password." })}
        />
        <div>
          <Input
            label="New password"
            type="password"
            autoComplete="new-password"
            error={errors.new_password?.message}
            {...register("new_password", {
              required: "Choose a new password.",
              minLength: { value: 8, message: "Use at least 8 characters." },
            })}
          />
          <PasswordStrength password={next} />
        </div>
        <Input
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          error={errors.confirm?.message}
          {...register("confirm", { validate: (v) => v === next || "The passwords don't match." })}
        />
        <div className="flex justify-end pt-2">
          <Button type="submit" loading={isSubmitting}>
            Update password
          </Button>
        </div>
      </form>
    </Card>
  );
}

export default function SharedAccount() {
  useTitle("Account");
  const user = useUser();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Account" subtitle="Your personal details and sign-in." />
      <div className="space-y-6">
        <ProfileCard user={user} />
        <PasswordCard />
      </div>
    </div>
  );
}
