"use client";

import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { z } from "zod";
import { roundCompleteSchema, type RoundCompleteInput } from "@icmp/shared";

// Input type (notifyStudent has a default → optional on input) for the form.
type RoundFormValues = z.input<typeof roundCompleteSchema>;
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

export function RoundDialog({
  open,
  onOpenChange,
  loading,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loading?: boolean;
  onConfirm: (input: RoundCompleteInput) => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<RoundFormValues>({
    resolver: zodResolver(roundCompleteSchema) as never,
    defaultValues: {
      date: "",
      time: "10:00",
      venue: "",
      contactPerson: "",
      remarks: "",
      notifyStudent: true,
    },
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
          <DialogTitle>Mark Round 1 Complete</DialogTitle>
          <DialogDescription>
            All fields are required. This creates a timeline entry and an audit log.
          </DialogDescription>
        </DialogHeader>

        <form
          id="round-form"
          onSubmit={handleSubmit((values) =>
            onConfirm(roundCompleteSchema.parse(values) as RoundCompleteInput),
          )}
          className="space-y-4"
          noValidate
        >
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="date">Date *</Label>
              <Controller
                control={control}
                name="date"
                render={({ field }) => (
                  <DatePicker
                    value={field.value || ""}
                    onChange={field.onChange}
                    placeholder="Select date…"
                  />
                )}
              />
              {errors.date ? <p className="text-xs text-destructive">{errors.date.message}</p> : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="time">Time *</Label>
              <Input id="time" type="time" aria-invalid={!!errors.time} {...register("time")} />
              {errors.time ? <p className="text-xs text-destructive">{errors.time.message}</p> : null}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="venue">Venue *</Label>
              <Input id="venue" placeholder="Seminar Hall A" aria-invalid={!!errors.venue} {...register("venue")} />
              {errors.venue ? <p className="text-xs text-destructive">{errors.venue.message}</p> : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contactPerson">Contact Person *</Label>
              <Input id="contactPerson" placeholder="Dr. Mehta" aria-invalid={!!errors.contactPerson} {...register("contactPerson")} />
              {errors.contactPerson ? <p className="text-xs text-destructive">{errors.contactPerson.message}</p> : null}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="remarks">Remarks *</Label>
            <Textarea id="remarks" rows={3} aria-invalid={!!errors.remarks} {...register("remarks")} />
            {errors.remarks ? <p className="text-xs text-destructive">{errors.remarks.message}</p> : null}
          </div>

          <Controller
            control={control}
            name="notifyStudent"
            render={({ field }) => (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-[var(--radius)] border border-border bg-muted/40 p-3">
                <Checkbox
                  checked={field.value}
                  onCheckedChange={(v) => field.onChange(v === true)}
                  className="mt-0.5"
                />
                <span className="text-sm">
                  <span className="font-medium text-foreground">Email the student automatically</span>
                  <span className="block text-xs text-muted-foreground">
                    Sends the Round 1 completion email with the venue, date, time, and contact person.
                  </span>
                </span>
              </label>
            )}
          />
        </form>

        <DialogFooter>
          <Button variant="outline" className="cursor-pointer" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="round-form" className="cursor-pointer" disabled={loading}>
            {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</> : "Mark Complete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
