"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, ChevronLeft, ChevronRight } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { fmtRelative } from "@/lib/format";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from "@/lib/queries/misc";

export function NotificationBell() {
  const [page, setPage] = useState(1);
  const { data } = useNotifications(page);
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();

  const unread = data?.unreadCount ?? 0;
  const items = data?.items ?? [];
  const totalPages = data?.totalPages ?? 1;
  // Clamped, so clearing the last page never leaves the view stranded past the
  // end of the list.
  const safePage = Math.min(page, totalPages);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative cursor-pointer"
          aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        >
          <Bell className="h-5 w-5" aria-hidden="true" />
          {unread > 0 ? (
            <span className="absolute right-1.5 top-1.5 flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 overflow-hidden bg-popover p-0">
        <div className="flex items-center justify-between border-b border-border bg-popover px-4 py-3">
          <p className="text-sm font-semibold">Notifications</p>
          {unread > 0 ? (
            <button
              onClick={() => { markAll.mutate(); setPage(1); }}
              className="flex cursor-pointer items-center gap-1 text-xs text-primary hover:underline"
            >
              <CheckCheck className="h-3.5 w-3.5" /> Mark all read
            </button>
          ) : null}
        </div>
        <div className="max-h-96 overflow-y-auto overscroll-contain bg-popover">
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">
              You&apos;re all caught up.
            </p>
          ) : (
            <ul className="divide-y divide-border bg-popover">
              {items.map((n, i) => {
                const body = (
                  <div
                    className={cn(
                      "flex flex-col gap-0.5 px-4 py-3 transition-colors hover:bg-muted",
                      !n.read && "bg-accent/40",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-foreground">{n.title}</p>
                      {!n.read ? (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                      ) : null}
                    </div>
                    <p className="text-xs text-muted-foreground">{n.message}</p>
                    <p className="text-[11px] text-muted-foreground/70">
                      {fmtRelative(n.createdAt)}
                    </p>
                  </div>
                );
                return (
                  <li key={n.id ?? i} onClick={() => !n.read && markRead.mutate(n.id)}>
                    {n.link ? (
                      <Link href={n.link} className="block cursor-pointer">
                        {body}
                      </Link>
                    ) : (
                      <div className="cursor-pointer">{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        {totalPages > 1 ? (
          <div className="flex items-center justify-between border-t border-border bg-popover px-3 py-2">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 cursor-pointer px-2"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </Button>
            <span className="text-[11px] text-muted-foreground">
              Page {safePage} of {totalPages}
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 cursor-pointer px-2"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
