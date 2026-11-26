"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileSpreadsheet, FileText, FileDown } from "lucide-react";
import { toast } from "sonner";
import type { ReportType } from "@icmp/shared";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api, apiUrl } from "@/lib/api";
import { shortDept } from "@/lib/format";

interface ReportTable {
  title: string;
  columns: string[];
  rows: (string | number)[][];
}

const REPORTS: { value: ReportType; label: string }[] = [
  { value: "applications", label: "Applications Report" },
  { value: "department", label: "Department Report" },
  { value: "selections", label: "Selection Report" },
  { value: "final", label: "Final Report" },
];

const REPORT_ITEMS: Record<string, string> = Object.fromEntries(
  REPORTS.map((r) => [r.value, r.label]),
);

export default function ReportsPage() {
  const [type, setType] = useState<ReportType>("applications");

  const { data, isLoading } = useQuery({
    queryKey: ["report", type],
    queryFn: () => api.get<ReportTable>(`/reports/${type}`),
  });

  const exportFile = async (format: "excel" | "csv" | "pdf") => {
    try {
      const res = await fetch(apiUrl(`/reports/${type}/export?format=${format}`), {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const ext = format === "excel" ? "xlsx" : format;
      a.download = `${type}-report.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${format.toUpperCase()}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed");
    }
  };

  return (
    <>
      <PageHeader title="Reports" description="Generate and export reports as Excel, CSV, or PDF." />

      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <Select items={REPORT_ITEMS} value={type} onValueChange={(v) => setType(v as ReportType)}>
          <SelectTrigger className="w-full sm:w-64" aria-label="Report type"><SelectValue /></SelectTrigger>
          <SelectContent>
            {REPORTS.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="cursor-pointer" onClick={() => exportFile("excel")}>
            <FileSpreadsheet className="h-4 w-4" /> Excel
          </Button>
          <Button variant="outline" className="cursor-pointer" onClick={() => exportFile("csv")}>
            <FileDown className="h-4 w-4" /> CSV
          </Button>
          <Button variant="outline" className="cursor-pointer" onClick={() => exportFile("pdf")}>
            <FileText className="h-4 w-4" /> PDF
          </Button>
        </div>
      </Card>

      <Card className="overflow-hidden p-0">
        <div className="border-b border-border px-5 py-3">
          <h2 className="text-sm font-semibold">{data?.title ?? "Report"}</h2>
          <p className="text-xs text-muted-foreground">{data ? `${data.rows.length} records` : ""}</p>
        </div>
        <div className="max-h-[calc(100vh-24rem)] overflow-auto [&_[data-slot=table-container]]:overflow-visible">
          {isLoading || !data ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-6 w-full" />)}
            </div>
          ) : (
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-card">
                <TableRow>
                  {data.columns.map((c) => <TableHead key={c}>{c}</TableHead>)}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.rows.slice(0, 200).map((row, i) => (
                  <TableRow key={i}>
                    {row.map((cell, j) => (
                      <TableCell key={j} className={j === 0 ? "font-medium" : "text-muted-foreground"}>
                        {data.columns[j] === "Post Dept" && cell !== "—" ? (
                          <span title={String(cell)}>{shortDept(String(cell))}</span>
                        ) : (
                          cell
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
        {data && data.rows.length > 200 ? (
          <p className="border-t border-border px-5 py-2 text-xs text-muted-foreground">
            Showing first 200 of {data.rows.length}. Export for the full report.
          </p>
        ) : null}
      </Card>
    </>
  );
}
