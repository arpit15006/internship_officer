"use client";

import { useEffect } from "react";
import { io, type Socket } from "socket.io-client";
import { useQueryClient } from "@tanstack/react-query";
import { API_BASE } from "@/lib/api";

/**
 * Real-time sync: connects to the backend Socket.IO server and, on every
 * `data:changed` event (emitted by the backend's MongoDB change stream when ANY
 * of the four portals writes), invalidates the affected TanStack Query keys so
 * the UI refetches the latest DB state instantly — no manual refresh, no focus
 * needed. Non-blocking: if the socket can't connect, the existing
 * refetch-on-focus/mount behavior still keeps data fresh.
 */

// Map a server resource name → the query keys to invalidate on the client.
const RESOURCE_KEYS: Record<string, string[]> = {
  applications: ["applications", "dashboard"],
  advertisements: ["advertisements", "dashboard"],
  notifications: ["notifications"],
  emails: ["emails"],
  students: ["applications"],
  internships: ["advertisements"],
  dashboard: ["dashboard"],
};

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient();

  useEffect(() => {
    // API_BASE is the backend origin in dev ("http://localhost:4000"); empty
    // string means same-origin, which socket.io-client handles too.
    const socket: Socket = io(API_BASE || undefined, {
      path: "/socket.io",
      withCredentials: true,
      transports: ["websocket", "polling"],
    });

    socket.on("data:changed", (payload: { resource?: string }) => {
      const keys = RESOURCE_KEYS[payload?.resource ?? ""] ?? [];
      for (const key of keys) {
        qc.invalidateQueries({ queryKey: [key] });
      }
    });

    return () => {
      socket.off("data:changed");
      socket.disconnect();
    };
  }, [qc]);

  return <>{children}</>;
}
