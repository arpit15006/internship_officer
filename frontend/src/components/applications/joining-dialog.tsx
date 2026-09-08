"use client";

import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { z } from "zod";
import { readyToJoinSchema, type ReadyToJoinInput } from "@icmp/shared";

type JoiningFormValues = z.input<typeof readyToJoinSchema>;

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

export function JoiningDialog({
  open,
  onOpenChange,
  loading,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loading?: boolean;
  onConfirm: (input: ReadyToJoinInput) => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<JoiningFormValues>({
    resolver: zodResolver(readyToJoinSchema) as never,
    defaultValues: {
      startDate: "",
      joiningTime: "09:00",
      reportingVenue: "",
      reportingInstructions: "Report to HR division with all original academic transcripts and certificates.",
      offerLetterNotes: "We are pleased to offer you this internship position based on your successful interview and training evaluations.",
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
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Generate Offer Letter & Confirm Joining</DialogTitle>
          <DialogDescription>
            Specify the joining details. The student is notified in the portal and emailed their offer letter (PDF attached).
          </DialogDescription>
        </DialogHeader>

        <form
          id="joining-form"
          onSubmit={handleSubmit((values) =>
            onConfirm(readyToJoinSchema.parse(values) as ReadyToJoinInput),
          )}
          className="space-y-4"
          noValidate
        >
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="startDate">Start Date *</Label>
              <Controller
                control={control}
                name="startDate"
                render={({ field }) => (
                  <DatePicker
                    value={field.value || ""}
                    onChange={field.onChange}
                    placeholder="Select date…"
                  />
                )}
              />
              {errors.startDate ? <p className="text-xs text-destructive">{errors.startDate.message}</p> : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="joiningTime">Reporting Time *</Label>
              <Input
                id="joiningTime"
                type="time"
                aria-invalid={!!errors.joiningTime}
                {...register("joiningTime")}
              />
              {errors.joiningTime ? <p className="text-xs text-destructive">{errors.joiningTime.message}</p> : null}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reportingVenue">Reporting Venue *</Label>
            <Input
              id="reportingVenue"
              placeholder="HR block, Admin building"
              aria-invalid={!!errors.reportingVenue}
              {...register("reportingVenue")}
            />
            {errors.reportingVenue ? <p className="text-xs text-destructive">{errors.reportingVenue.message}</p> : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reportingInstructions">Reporting Instructions *</Label>
            <Textarea
              id="reportingInstructions"
              placeholder="Bring certificates, ID proof, copy of passport..."
              className="resize-none h-16"
              aria-invalid={!!errors.reportingInstructions}
              {...register("reportingInstructions")}
            />
            {errors.reportingInstructions ? (
              <p className="text-xs text-destructive">{errors.reportingInstructions.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="offerLetterNotes">Offer Letter Notes *</Label>
            <Textarea
              id="offerLetterNotes"
              placeholder="Terms and conditions, stipend confirmations, etc..."
              className="resize-none h-20"
              aria-invalid={!!errors.offerLetterNotes}
              {...register("offerLetterNotes")}
            />
            {errors.offerLetterNotes ? (
              <p className="text-xs text-destructive">{errors.offerLetterNotes.message}</p>
            ) : null}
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
            form="joining-form"
            className="cursor-pointer"
            disabled={loading}
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Email Offer Letter"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
