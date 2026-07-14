"use client";

import { useRef } from "react";
import { toast } from "sonner";
import type { RejectInput } from "@icmp/shared";
import { useReject } from "@/lib/queries/applications";

const UNDO_MS = 30_000;

/**
 * Reject with a 30-second undo window. The destructive API call is deferred;
 * a toast offers "Undo" for 30s. If the user doesn't undo, the reject fires.
 */
export function useRejectWithUndo() {
  const reject = useReject();
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const rejectWithUndo = (
    id: string,
    studentName: string,
    input: RejectInput,
    onCommitted?: () => void,
  ) => {
    // Cancel any existing pending reject for this id.
    const existing = timers.current.get(id);
    if (existing) clearTimeout(existing);

    const timer = setTimeout(() => {
      timers.current.delete(id);
      reject.mutate(
        { id, input },
        {
          onSuccess: () => onCommitted?.(),
          onError: (e) =>
            toast.error(e instanceof Error ? e.message : "Reject failed"),
        },
      );
    }, UNDO_MS);

    timers.current.set(id, timer);

    toast(`${studentName} will be rejected`, {
      description: `Reason: ${input.reason}`,
      duration: UNDO_MS,
      action: {
        label: "Undo",
        onClick: () => {
          const t = timers.current.get(id);
          if (t) {
            clearTimeout(t);
            timers.current.delete(id);
            toast.success("Rejection cancelled");
          }
        },
      },
    });
  };

  return { rejectWithUndo, isPending: reject.isPending };
}
