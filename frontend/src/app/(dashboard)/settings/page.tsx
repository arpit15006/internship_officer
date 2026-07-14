"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { changePasswordSchema, type ChangePasswordInput } from "@icmp/shared";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useChangePassword, useMe } from "@/lib/queries/auth";
import { ApiError } from "@/lib/api";
import { initials } from "@/lib/format";

export default function SettingsPage() {
  const { data: user } = useMe();
  const change = useChangePassword();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  const onSubmit = async (values: ChangePasswordInput) => {
    try {
      await change.mutateAsync(values);
      toast.success("Password updated");
      reset();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to update password";
      setError("currentPassword", { message: msg });
    }
  };

  return (
    <>
      <PageHeader title="Settings" description="Manage your officer account." />

      <Card className="p-6">
        <h2 className="mb-4 text-sm font-semibold">Profile</h2>
        <div className="flex items-center gap-4">
          <Avatar className="h-14 w-14">
            <AvatarFallback className="bg-primary text-lg text-primary-foreground">
              {user ? initials(user.name) : "?"}
            </AvatarFallback>
          </Avatar>
          <div>
            <p className="text-sm font-medium">{user?.name}</p>
            <p className="text-sm text-muted-foreground">{user?.email}</p>
            <p className="mt-1 text-xs text-muted-foreground">Role: Internship Cell Officer</p>
          </div>
        </div>
      </Card>

      <Card className="max-w-lg p-6">
        <h2 className="mb-4 text-sm font-semibold">Change Password</h2>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="currentPassword">Current Password</Label>
            <Input id="currentPassword" type="password" autoComplete="current-password" {...register("currentPassword")} />
            {errors.currentPassword ? <p className="text-xs text-destructive">{errors.currentPassword.message}</p> : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="newPassword">New Password</Label>
            <Input id="newPassword" type="password" autoComplete="new-password" {...register("newPassword")} />
            {errors.newPassword ? <p className="text-xs text-destructive">{errors.newPassword.message}</p> : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirmPassword">Confirm New Password</Label>
            <Input id="confirmPassword" type="password" autoComplete="new-password" {...register("confirmPassword")} />
            {errors.confirmPassword ? <p className="text-xs text-destructive">{errors.confirmPassword.message}</p> : null}
          </div>
          <Button type="submit" className="cursor-pointer" disabled={change.isPending}>
            {change.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Updating…</> : "Update Password"}
          </Button>
        </form>
      </Card>
    </>
  );
}
