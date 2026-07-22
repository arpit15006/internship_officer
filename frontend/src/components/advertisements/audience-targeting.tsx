"use client";

import { useMemo, useState } from "react";
import { ChevronRight, Search } from "lucide-react";
import type { AdTargetingInput } from "@icmp/shared";
import { Input } from "@/components/ui/input";
import { useInstitutes } from "@/lib/queries/misc";
import { cn } from "@/lib/utils";

/**
 * Email-audience selector for an advertisement — a searchable accordion tree of
 * the 39 institutes and their academic departments, with a "Parul University"
 * master toggle, per-institute "Select all departments", and a live summary.
 * Controls WHO receives the announcement email (one mail per group alias) —
 * portal visibility is unaffected (every student sees every ad).
 */
export function AudienceTargeting({
  value,
  onChange,
}: {
  value: AdTargetingInput | undefined;
  onChange: (v: AdTargetingInput) => void;
}) {
  const { data: institutes = [] } = useInstitutes();
  const [search, setSearch] = useState("");
  const [openCodes, setOpenCodes] = useState<Set<string>>(new Set());

  const t: AdTargetingInput = value ?? { allInstitutes: false, institutes: [] };
  const selFor = (code: string) => t.institutes.find((i) => i.code === code);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return institutes;
    return institutes
      .map((i) => {
        const codeHit = i.code.toLowerCase().includes(q);
        const depts = i.departments.filter((d) => d.toLowerCase().includes(q));
        if (codeHit) return i;
        if (depts.length) return { ...i, departments: depts };
        return null;
      })
      .filter(Boolean) as typeof institutes;
  }, [institutes, search]);

  const summary = useMemo(() => {
    if (t.allInstitutes) return "Parul University — all institutes, everyone";
    const insts = t.institutes.length;
    const depts = t.institutes.reduce(
      (n, i) => n + (i.allDepartments ? 0 : i.departments.length),
      0,
    );
    const allDeptInsts = t.institutes.filter((i) => i.allDepartments).length;
    if (!insts) return "No audience selected — email will be skipped";
    const parts = [`${insts} institute${insts > 1 ? "s" : ""}`];
    if (allDeptInsts) parts.push(`${allDeptInsts} × all departments`);
    if (depts) parts.push(`${depts} department${depts > 1 ? "s" : ""}`);
    return `Selected: ${parts.join(" · ")}`;
  }, [t]);

  const toggleMaster = (checked: boolean) =>
    onChange({ allInstitutes: checked, institutes: checked ? [] : t.institutes });

  const toggleInstitute = (code: string, checked: boolean) => {
    const rest = t.institutes.filter((i) => i.code !== code);
    onChange({
      allInstitutes: false,
      institutes: checked ? [...rest, { code, allDepartments: true, departments: [] }] : rest,
    });
  };

  const toggleAllDepts = (code: string, checked: boolean) => {
    const rest = t.institutes.filter((i) => i.code !== code);
    onChange({
      allInstitutes: false,
      institutes: checked
        ? [...rest, { code, allDepartments: true, departments: [] }]
        : rest, // unchecking "select all" deselects the institute entirely
    });
  };

  const toggleDept = (code: string, dept: string, checked: boolean) => {
    const cur = selFor(code);
    const others = t.institutes.filter((i) => i.code !== code);
    const baseDepts = cur && !cur.allDepartments ? cur.departments : [];
    const depts = checked ? [...new Set([...baseDepts, dept])] : baseDepts.filter((d) => d !== dept);
    onChange({
      allInstitutes: false,
      institutes: depts.length
        ? [...others, { code, allDepartments: false, departments: depts }]
        : others,
    });
  };

  const toggleOpen = (code: string) =>
    setOpenCodes((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });

  return (
    <div className="space-y-2 rounded-lg border border-border p-3">
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search institute / department…"
          className="h-8 pl-8 text-sm"
        />
      </div>

      <label className="flex cursor-pointer items-center gap-2 rounded-md bg-muted/50 px-2 py-1.5 text-sm font-medium">
        <input
          type="checkbox"
          checked={t.allInstitutes}
          onChange={(e) => toggleMaster(e.target.checked)}
          className="h-4 w-4 cursor-pointer accent-primary"
        />
        Parul University <span className="font-normal text-muted-foreground">(all institutes — everyone)</span>
      </label>

      <div className={cn("max-h-64 space-y-0.5 overflow-y-auto pr-1", t.allInstitutes && "pointer-events-none opacity-40")}>
        {filtered.map((inst) => {
          const sel = selFor(inst.code);
          const open = openCodes.has(inst.code) || !!search.trim();
          return (
            <div key={inst.code} className="rounded-md">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => toggleOpen(inst.code)}
                  className="rounded p-0.5 hover:bg-muted"
                  aria-label={`Toggle ${inst.code}`}
                >
                  <ChevronRight className={cn("h-3.5 w-3.5 text-muted-foreground transition-transform", open && "rotate-90")} />
                </button>
                <label className="flex flex-1 cursor-pointer items-center gap-2 rounded px-1 py-1 text-sm hover:bg-muted/60">
                  <input
                    type="checkbox"
                    checked={!!sel}
                    ref={(el) => {
                      if (el) el.indeterminate = !!sel && !sel.allDepartments;
                    }}
                    onChange={(e) => toggleInstitute(inst.code, e.target.checked)}
                    className="h-4 w-4 cursor-pointer accent-primary"
                  />
                  <span className="font-medium">{inst.code}</span>
                  <span className="text-xs text-muted-foreground">({inst.departments.length} depts)</span>
                </label>
              </div>
              {open ? (
                <div className="ml-7 space-y-0.5 border-l border-border pl-3">
                  <label className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-xs font-medium hover:bg-muted/60">
                    <input
                      type="checkbox"
                      checked={!!sel?.allDepartments}
                      onChange={(e) => toggleAllDepts(inst.code, e.target.checked)}
                      className="h-3.5 w-3.5 cursor-pointer accent-primary"
                    />
                    Select all departments
                  </label>
                  {inst.departments.map((d) => (
                    <label key={d} className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-xs hover:bg-muted/60">
                      <input
                        type="checkbox"
                        checked={!!sel && (sel.allDepartments || sel.departments.includes(d))}
                        disabled={!!sel?.allDepartments}
                        onChange={(e) => toggleDept(inst.code, d, e.target.checked)}
                        className="h-3.5 w-3.5 cursor-pointer accent-primary"
                      />
                      {d}
                    </label>
                  ))}
                </div>
              ) : null}
            </div>
          );
        })}
        {filtered.length === 0 ? (
          <p className="px-2 py-3 text-center text-xs text-muted-foreground">No matches.</p>
        ) : null}
      </div>

      <p className="rounded-md bg-muted/40 px-2 py-1.5 text-xs text-muted-foreground">{summary}</p>
    </div>
  );
}
