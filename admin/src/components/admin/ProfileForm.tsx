"use client";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { adminProfileSchema } from "@/lib/validation";
import { adminApi } from "@/lib/adminClient";
import { useToast } from "./ui";

type Values = z.input<typeof adminProfileSchema>;

export function ProfileForm({ name, email }: { name: string; email: string }) {
  const router = useRouter();
  const toast = useToast();
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(adminProfileSchema),
    defaultValues: { name, email, currentPassword: "", newPassword: "" },
  });
  async function onSubmit(v: Values) {
    try {
      await adminApi("/api/admin/profile", "PUT", v);
      toast("success", "Profile updated");
      reset({ ...v, currentPassword: "", newPassword: "" });
      router.refresh();
    } catch (e) { toast("error", (e as Error).message); }
  }
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="admin-card max-w-xl space-y-4">
      <div><label className="admin-label">Name</label><input className="admin-input" {...register("name")} />{errors.name && <p className="field-error">{errors.name.message}</p>}</div>
      <div><label className="admin-label">Email</label><input type="email" className="admin-input" autoComplete="username" {...register("email")} />{errors.email && <p className="field-error">{errors.email.message}</p>}</div>
      <hr />
      <p className="text-sm text-gray-500">To change your email or password, enter your current password.</p>
      <div><label className="admin-label">Current password</label><input type="password" autoComplete="current-password" className="admin-input" {...register("currentPassword")} />{errors.currentPassword && <p className="field-error">{errors.currentPassword.message}</p>}</div>
      <div><label className="admin-label">New password</label><input type="password" autoComplete="new-password" className="admin-input" {...register("newPassword")} />{errors.newPassword && <p className="field-error">{errors.newPassword.message}</p>}</div>
      <div className="flex justify-end"><button disabled={isSubmitting} className="btn-navy">{isSubmitting ? "Saving…" : "Save profile"}</button></div>
    </form>
  );
}
