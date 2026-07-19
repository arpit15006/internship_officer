"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { DesktopSidebar } from "@/components/shell/sidebar";
import { Navbar } from "@/components/shell/navbar";
import { PageTransition } from "@/components/page-transition";
import { useMe } from "@/lib/queries/auth";

/**
 * Client-side auth guard. The portal is single-role; if /auth/me fails the
 * cookie is missing/expired and we bounce to /login. (HttpOnly cookies are
 * forwarded by the Next proxy, so a server check would duplicate this.)
 */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { data: user, isLoading, isError } = useMe();

  useEffect(() => {
    if (!isLoading && isError) router.replace("/login");
  }, [isLoading, isError, router]);

  if (isLoading || isError || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Loading" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-background">
      <DesktopSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-7xl">
            <PageTransition className="space-y-6">{children}</PageTransition>
          </div>
        </main>
      </div>
    </div>
  );
}
