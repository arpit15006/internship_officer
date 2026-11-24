"use client";

import { useState } from "react";
import { ExternalLink, Mail } from "lucide-react";
import { EMAIL_TEMPLATE_LABELS } from "@icmp/shared";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { TemplateEditor } from "@/components/emails/template-editor";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { useEmailLogs } from "@/lib/queries/misc";
import { fmtDateTime } from "@/lib/format";

// ---------------------------------------------------------------------------
// Email logs — every mail this portal has sent (paged: it grows without end).
// ---------------------------------------------------------------------------
function Logs() {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useEmailLogs({ page, limit: 15 });
  const items = data?.items ?? [];

  return (
    <Card className="overflow-hidden p-0">
      <div className="max-h-[calc(100vh-22rem)] overflow-auto [&_[data-slot=table-container]]:overflow-visible">
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-card">
            <TableRow>
              <TableHead>Recipient</TableHead>
              <TableHead>Template</TableHead>
              <TableHead>Subject</TableHead>
              <TableHead>Sent By</TableHead>
              <TableHead>Sent At</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}><TableCell colSpan={7}><Skeleton className="h-6 w-full" /></TableCell></TableRow>
              ))
            ) : items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="p-0">
                  <EmptyState icon={Mail} title="No emails sent yet" description="Sent emails are logged here permanently." />
                </TableCell>
              </TableRow>
            ) : (
              items.map((log) => (
                <TableRow key={log.id}>
                  <TableCell>
                    <p className="font-medium text-foreground">{log.recipientName}</p>
                    <p className="text-xs text-muted-foreground">{log.recipient}</p>
                  </TableCell>
                  <TableCell><Badge variant="secondary">{EMAIL_TEMPLATE_LABELS[log.template]}</Badge></TableCell>
                  <TableCell className="max-w-xs truncate text-muted-foreground">{log.subject}</TableCell>
                  <TableCell className="text-muted-foreground">{log.sentByName}</TableCell>
                  <TableCell className="text-muted-foreground">{fmtDateTime(log.sentAt)}</TableCell>
                  <TableCell>
                    <Badge
                      className={
                        log.deliveryStatus === "sent"
                          ? "bg-success/10 text-success border-transparent"
                          : "bg-destructive/10 text-destructive border-transparent"
                      }
                      variant="secondary"
                    >
                      {log.deliveryStatus}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {log.previewUrl ? (
                      <a href={log.previewUrl} target="_blank" rel="noreferrer" aria-label="Open preview" className="cursor-pointer">
                        <ExternalLink className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                      </a>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      {data && data.totalPages > 1 ? (
        <div className="flex items-center justify-between gap-4 p-3 border-t border-border">
          <p className="text-sm text-muted-foreground">
            Page {page} of {data.totalPages}
          </p>
          <Pagination className="mx-0 w-auto">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    if (page > 1) setPage((p) => p - 1);
                  }}
                  className={page <= 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                />
              </PaginationItem>
              <PaginationItem>
                <PaginationNext
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    if (page < data.totalPages) setPage((p) => p + 1);
                  }}
                  className={page >= data.totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      ) : null}
    </Card>
  );
}

export default function EmailsPage() {
  return (
    <>
      <PageHeader
        title="Email Center"
        description="Edit the emails this portal sends, and see every email that went out."
      />
      <Tabs defaultValue="templates">
        <TabsList>
          <TabsTrigger value="templates" className="cursor-pointer">Templates</TabsTrigger>
          <TabsTrigger value="logs" className="cursor-pointer">Email Logs</TabsTrigger>
        </TabsList>
        <TabsContent value="templates" className="mt-4">
          <TemplateEditor />
        </TabsContent>
        <TabsContent value="logs" className="mt-4">
          <Logs />
        </TabsContent>
      </Tabs>
    </>
  );
}
