"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { GraduationCap, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loginSchema, type LoginInput } from "@/lib/validation";
import { useLogin } from "@/lib/queries/auth";
import { ApiError } from "@/lib/api";

export default function LoginPage() {
  const login = useLogin();
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  // Demo credentials match the seeded officer account.
  const fillDemoCredentials = () => {
    setValue("email", "officer@icmp.local", { shouldValidate: true });
    setValue("password", "ChangeMe@123", { shouldValidate: true });
  };

  const onSubmit = async (values: LoginInput) => {
    try {
      await login.mutateAsync(values);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Login failed";
      setError("root", { message: msg });
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-background to-muted/30 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <div className="flex h-24 w-full items-center justify-center p-1">
            <img
              src="/Parul University.svg"
              alt="Parul University Logo"
              className="h-20 w-auto object-contain"
            />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Internship Cell Portal</h1>
            <p className="text-sm text-muted-foreground">Sign in to your officer account</p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-4 rounded-[var(--radius)] border border-border bg-card p-6 shadow-sm"
          noValidate
        >
          {errors.root ? (
            <div
              role="alert"
              className="rounded-[var(--radius)] bg-destructive/10 px-3 py-2 text-sm text-destructive ring-1 ring-destructive/20"
            >
              {errors.root.message}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="officer@icmp.local"
              aria-invalid={!!errors.email}
              {...register("email")}
            />
            {errors.email ? (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              aria-invalid={!!errors.password}
              {...register("password")}
            />
            {errors.password ? (
              <p className="text-xs text-destructive">{errors.password.message}</p>
            ) : null}
          </div>

          <Button type="submit" className="w-full cursor-pointer" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Signing in…
              </>
            ) : (
              "Sign in"
            )}
          </Button>

          <Button
            type="button"
            variant="outline"
            className="w-full cursor-pointer"
            onClick={fillDemoCredentials}
            disabled={isSubmitting}
          >
            <Sparkles className="h-4 w-4" /> Use demo credentials
          </Button>
        </form>

        <p className="mt-4 text-center text-xs text-muted-foreground">
          Authorized internship cell personnel only.
        </p>
      </div>
    </main>
  );
}
