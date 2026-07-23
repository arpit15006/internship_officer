"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, MoreHorizontal, Search, Eye, Pencil, Archive, Lock, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ADVERTISEMENT_STATUSES, DEPARTMENTS, type AdvertisementStatus } from "@icmp/shared";
import { useDepartments } from "@/lib/queries/misc";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/empty-state";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAdvertisements, useAdvertisementAction } from "@/lib/queries/advertisements";
import { fmtDate } from "@/lib/format";
import { Megaphone } from "lucide-react";

const ALL = "__all__";

// value → label maps so Base UI's <SelectValue> shows the label, not the raw value.
const STATUS_ITEMS: Record<string, string> = {
  [ALL]: "All statuses",
  ...Object.fromEntries(ADVERTISEMENT_STATUSES.map((s) => [s, s])),
};
const DEPT_ITEMS: Record<string, string> = {
  [ALL]: "All departments",
  ...Object.fromEntries(DEPARTMENTS.map((d) => [d, d])),
};

export default function AdvertisementsPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>(ALL);
  const [department, setDepartment] = useState<string>(ALL);
  const [confirm, setConfirm] = useState<{ id: string; action: "delete" } | null>(null);

  // Departments come from the Admin-owned collection (fallback to static list).
  const { data: deptData } = useDepartments();
  const deptNames = deptData?.length ? deptData.map((d) => d.name) : [...DEPARTMENTS];
  const deptItems: Record<string, string> = {
    [ALL]: "All departments",
    ...Object.fromEntries(deptNames.map((d) => [d, d])),
  };

  const { data, isLoading } = useAdvertisements({
    page,
    limit: 10,
    search: search || undefined,
    status: status === ALL ? undefined : (status as AdvertisementStatus),
    department: department === ALL ? undefined : (department as (typeof DEPARTMENTS)[number]),
  });

  const action = useAdvertisementAction();

  const runAction = (id: string, act: "close" | "archive" | "delete", label: string) => {
    action.mutate(
      { id, action: act },
      {
        onSuccess: () => toast.success(`Advertisement ${label}`),
        onError: (e) => toast.error(e instanceof Error ? e.message : "Action failed"),
      },
    );
  };

  const items = data?.items ?? [];

  return (
    <>
      <PageHeader
        title="Advertisements"
        description="Create and manage internship advertisements."
        actions={
          <Button asChild className="cursor-pointer">
            <Link href="/advertisements/create">
              <Plus className="h-4 w-4" /> New Advertisement
            </Link>
          </Button>
        }
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by title or department…"
              className="pl-9"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              aria-label="Search advertisements"
            />
          </div>
          <Select items={STATUS_ITEMS} value={status} onValueChange={(v) => { setStatus(v ?? ALL); setPage(1); }}>
            <SelectTrigger className="w-full sm:w-44" aria-label="Filter by status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All statuses</SelectItem>
              {ADVERTISEMENT_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select items={deptItems} value={department} onValueChange={(v) => { setDepartment(v ?? ALL); setPage(1); }}>
            <SelectTrigger className="w-full sm:w-52" aria-label="Filter by department">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All departments</SelectItem>
              {deptNames.map((d) => (
                <SelectItem key={d} value={d}>{d}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Card>

      <Card className="overflow-hidden p-0">
        <div className="max-h-[calc(100vh-22rem)] overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-card">
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Department</TableHead>
                <TableHead className="text-right">Vacancy</TableHead>
                <TableHead className="text-right">Applications</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={7}><Skeleton className="h-6 w-full" /></TableCell>
                  </TableRow>
                ))
              ) : items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="p-0">
                    <EmptyState
                      icon={Megaphone}
                      title="No advertisements found"
                      description="Try adjusting filters, or create a new advertisement."
                    />
                  </TableCell>
                </TableRow>
              ) : (
                items.map((ad) => (
                  <TableRow
                    key={ad.id}
                    className="cursor-pointer"
                    onClick={() => router.push(`/advertisements/${ad.id}`)}
                  >
                    <TableCell className="font-medium text-foreground">{ad.title}</TableCell>
                    <TableCell className="text-muted-foreground">
                      <div className="flex max-w-[280px] items-center gap-1.5">
                        <span className="truncate" title={(ad.placementDepartments?.length ? ad.placementDepartments : [ad.department]).join(", ")}>
                          {(ad.placementDepartments?.length ? ad.placementDepartments : [ad.department])[0]}
                        </span>
                        {(ad.placementDepartments?.length ?? 0) > 1 ? (
                          <Badge
                            variant="secondary"
                            className="shrink-0 px-1.5 text-[10px] tabular-nums"
                            aria-label={`${ad.placementDepartments!.length - 1} more departments`}
                          >
                            +{ad.placementDepartments!.length - 1}
                          </Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{ad.vacancy}</TableCell>
                    <TableCell className="text-right tabular-nums">{ad.applicationsCount}</TableCell>
                    <TableCell><StatusBadge status={ad.status} /></TableCell>
                    <TableCell className="text-muted-foreground">{fmtDate(ad.createdAt)}</TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 cursor-pointer" aria-label="Row actions">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild className="cursor-pointer">
                            <Link href={`/advertisements/${ad.id}`}><Eye className="h-4 w-4" /> View</Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild className="cursor-pointer">
                            <Link href={`/advertisements/${ad.id}/edit`}><Pencil className="h-4 w-4" /> Edit</Link>
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="cursor-pointer" onClick={() => runAction(ad.id, "close", "closed")}>
                            <Lock className="h-4 w-4" /> Close
                          </DropdownMenuItem>
                          <DropdownMenuItem className="cursor-pointer" onClick={() => runAction(ad.id, "archive", "archived")}>
                            <Archive className="h-4 w-4" /> Archive
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="cursor-pointer text-destructive focus:text-destructive"
                            onClick={() => setConfirm({ id: ad.id, action: "delete" })}
                          >
                            <Trash2 className="h-4 w-4" /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {data && data.totalPages > 1 ? (
        <div className="flex items-center justify-between gap-4 px-1 py-2">
          <p className="text-sm text-muted-foreground">
            {data.total} record{data.total === 1 ? "" : "s"} · Page {data.page} of {data.totalPages}
          </p>
          <Pagination className="mx-0 w-auto">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    if (data.page > 1) setPage(data.page - 1);
                  }}
                  className={data.page <= 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                />
              </PaginationItem>
              <PaginationItem>
                <PaginationNext
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    if (data.page < data.totalPages) setPage(data.page + 1);
                  }}
                  className={data.page >= data.totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      ) : null}

      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Delete advertisement?"
        description="This performs a soft delete — the record is retained for audit but hidden from listings. This action is logged."
        confirmLabel="Delete"
        destructive
        loading={action.isPending}
        onConfirm={() => {
          if (confirm) {
            runAction(confirm.id, "delete", "deleted");
            setConfirm(null);
          }
        }}
      />
    </>
  );
}
