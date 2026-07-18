"use client";

import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { z } from "zod";
import { shortlistSchema, type ShortlistInput } from "@icmp/shared";
import { useAdvertisement } from "@/lib/queries/advertisements";

type ShortlistFormValues = z.input<typeof shortlistSchema>;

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
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";

export function ShortlistDialog({
  open,
  onOpenChange,
  loading,
  advertisementId,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loading?: boolean;
  advertisementId?: string;
  onConfirm: (input: ShortlistInput) => void;
}) {
  const { data: ad } = useAdvertisement(advertisementId);

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<ShortlistFormValues>({
    resolver: zodResolver(shortlistSchema) as never,
    defaultValues: {
      interviewDate: "",
      interviewTime: "10:00",
      venue: "",
      remarks: "",
      notifyStudent: true,
      forwardToCoordinator: true,
    },
    values: ad ? {
      interviewDate: ad.interviewDate || "",
      interviewTime: ad.interviewTime || "10:00",
      venue: ad.venue || "",
      remarks: "",
      notifyStudent: true,
      forwardToCoordinator: true,
    } : undefined,
  });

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
          <DialogTitle>Schedule Shortlist Interview</DialogTitle>
          <DialogDescription>
            Specify the interview details. The candidate will transition to Interview Scheduled status.
          </DialogDescription>
        </DialogHeader>

        <form
          id="shortlist-form"
          onSubmit={handleSubmit((values) =>
            onConfirm(shortlistSchema.parse(values) as ShortlistInput),
          )}
          className="space-y-4"
          noValidate
        >
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="interviewDate">Interview Date *</Label>
              <Controller
                control={control}
                name="interviewDate"
                render={({ field }) => (
                  <DatePicker
                    value={field.value || ""}
                    onChange={field.onChange}
                    placeholder="Select date…"
                  />
                )}
              />
              {errors.interviewDate ? (
                <p className="text-xs text-destructive">{errors.interviewDate.message}</p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="interviewTime">Interview Time *</Label>
              <Input
                id="interviewTime"
                type="time"
                aria-invalid={!!errors.interviewTime}
                {...register("interviewTime")}
              />
              {errors.interviewTime ? (
                <p className="text-xs text-destructive">{errors.interviewTime.message}</p>
              ) : null}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="venue">Venue *</Label>
            <Input
              id="venue"
              placeholder="Seminar Hall A, Block 3"
              aria-invalid={!!errors.venue}
              {...register("venue")}
            />
            {errors.venue ? <p className="text-xs text-destructive">{errors.venue.message}</p> : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="remarks">Remarks / Note</Label>
            <Textarea
              id="remarks"
              placeholder="Bring a printed copy of your resume and portfolio..."
              className="resize-none h-20"
              aria-invalid={!!errors.remarks}
              {...register("remarks")}
            />
            {errors.remarks ? <p className="text-xs text-destructive">{errors.remarks.message}</p> : null}
          </div>

          <div className="space-y-2 border-t border-border pt-3">
            <div className="flex items-center gap-2">
              <Controller
                name="notifyStudent"
                control={control}
                render={({ field }) => (
                  <Checkbox
                    id="notifyStudent"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                )}
              />
              <Label htmlFor="notifyStudent" className="text-xs font-normal">
                Email candidate interview call letter
              </Label>
            </div>
            <div className="flex items-center gap-2">
              <Controller
                name="forwardToCoordinator"
                control={control}
                render={({ field }) => (
                  <Checkbox
                    id="forwardToCoordinator"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                )}
              />
              <Label htmlFor="forwardToCoordinator" className="text-xs font-normal">
                Forward candidate details to coordinator authority
              </Label>
            </div>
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
            form="shortlist-form"
            className="cursor-pointer"
            disabled={loading}
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Schedule Interview"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
