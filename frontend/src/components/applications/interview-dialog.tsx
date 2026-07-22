"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { z } from "zod";
import { interviewCompleteSchema, type InterviewCompleteInput } from "@icmp/shared";
import { useAdvertisement } from "@/lib/queries/advertisements";

type InterviewFormValues = z.input<typeof interviewCompleteSchema>;

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function InterviewDialog({
  open,
  onOpenChange,
  loading,
  onConfirm,
  advertisementId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loading?: boolean;
  onConfirm: (input: InterviewCompleteInput) => void;
  /** The application's ad — its placementDepartments drive the routing radio. */
  advertisementId?: string;
}) {
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<InterviewFormValues>({
    resolver: zodResolver(interviewCompleteSchema) as never,
    defaultValues: {
      result: "Pass",
      remarks: "",
      recommendation: "Highly recommended for training. Demonstrates strong problem solving.",
      decision: "Select For Training",
      assignedDepartment: "",
    },
  });

  // The ad's placement departments — the student is routed to exactly ONE.
  const { data: ad } = useAdvertisement(open ? advertisementId : undefined);
  const deptOptions = ad?.placementDepartments?.length
    ? ad.placementDepartments
    : ad?.department
      ? [ad.department]
      : [];
  // Single placement department → preselect it.
  useEffect(() => {
    if (open && deptOptions.length === 1 && watch("assignedDepartment") !== deptOptions[0]) {
      setValue("assignedDepartment", deptOptions[0], { shouldValidate: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, deptOptions.join("|")]);

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) reset();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Complete Scheduled Interview</DialogTitle>
          <DialogDescription>
            Submit the official interview results. The candidate will transition to Selected For Training status.
          </DialogDescription>
        </DialogHeader>

        <form
          id="interview-form"
          onSubmit={handleSubmit((values) =>
            onConfirm(interviewCompleteSchema.parse(values) as InterviewCompleteInput),
          )}
          className="space-y-4"
          noValidate
        >
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="result">Interview Result *</Label>
              <Input
                id="result"
                placeholder="Pass / Qualified"
                aria-invalid={!!errors.result}
                {...register("result")}
              />
              {errors.result ? <p className="text-xs text-destructive">{errors.result.message}</p> : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="decision">Decision / Outcome *</Label>
              <Input
                id="decision"
                placeholder="Select For Training"
                aria-invalid={!!errors.decision}
                {...register("decision")}
              />
              {errors.decision ? <p className="text-xs text-destructive">{errors.decision.message}</p> : null}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="recommendation">Officer Recommendation *</Label>
            <Input
              id="recommendation"
              placeholder="Candidate shows excellent command over technical stack..."
              aria-invalid={!!errors.recommendation}
              {...register("recommendation")}
            />
            {errors.recommendation ? (
              <p className="text-xs text-destructive">{errors.recommendation.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label>Send to Training Department *</Label>
            <p className="text-xs text-muted-foreground">
              The student trains in exactly one department — pick from this ad&apos;s placement departments.
            </p>
            <div className="space-y-1 rounded-lg border border-border p-3 max-h-40 overflow-y-auto">
              {deptOptions.length === 0 ? (
                <p className="text-xs text-muted-foreground">Loading placement departments…</p>
              ) : (
                deptOptions.map((d) => (
                  <label key={d} className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-sm hover:bg-muted/60">
                    <input
                      type="radio"
                      value={d}
                      {...register("assignedDepartment")}
                      className="h-4 w-4 cursor-pointer accent-primary"
                    />
                    {d}
                  </label>
                ))
              )}
            </div>
            {errors.assignedDepartment ? (
              <p className="text-xs text-destructive">{errors.assignedDepartment.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="remarks">Remarks / Internal notes</Label>
            <Textarea
              id="remarks"
              placeholder="Completed Round 1 technical interview."
              className="resize-none h-20"
              aria-invalid={!!errors.remarks}
              {...register("remarks")}
            />
            {errors.remarks ? <p className="text-xs text-destructive">{errors.remarks.message}</p> : null}
          </div>
        </form>

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            className="cursor-pointer"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="interview-form"
            className="cursor-pointer"
            disabled={loading}
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Submit Results"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
