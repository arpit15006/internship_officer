"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { RealtimeProvider } from "@/providers/realtime";

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // MongoDB is the single source of truth and is shared with the other
            // portals — always treat data as stale so navigating to or refocusing
            // a page refetches the latest DB state (near-real-time sync).
            staleTime: 0,
            retry: 1,
            refetchOnWindowFocus: true,
            refetchOnMount: true,
            refetchOnReconnect: true,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={client}>
      <RealtimeProvider>
        <TooltipProvider delay={200}>{children}</TooltipProvider>
      </RealtimeProvider>
      <Toaster position="top-right" richColors closeButton />
    </QueryClientProvider>
  );
}
