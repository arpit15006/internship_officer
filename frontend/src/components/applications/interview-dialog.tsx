"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, ChevronsUpDown, Loader2 } from "lucide-react";
import { z } from "zod";
import { interviewCompleteSchema, type InterviewCompleteInput } from "@icmp/shared";
import { useDepartments } from "@/lib/queries/misc";
import { cn } from "@/lib/utils";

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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";

export function InterviewDialog({
  open,
  onOpenChange,
  loading,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loading?: boolean;
  onConfirm: (input: InterviewCompleteInput) => void;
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
      recommendation: "",
      decision: "Select For Training",
      assignedDepartment: "",
    },
  });

  // Every administrative department: the Internship Cell picks where this
  // student trains, and that becomes their post department.
  const { data: departments, isLoading: deptsLoading } = useDepartments();
  const deptNames = [...new Set((departments ?? []).map((d) => d.name).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b),
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const chosen = watch("assignedDepartment");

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
            Submit the official interview results. The candidate will transition to Selected for Round 2 status.
          </DialogDescription>
        </DialogHeader>

        <form
          id="interview-form"
          // Result and decision are no longer asked: completing Round 1 always
          // means "Pass" and "Select For Training".
          onSubmit={handleSubmit((values) =>
            onConfirm(
              interviewCompleteSchema.parse({
                ...values,
                result: "Pass",
                decision: "Select For Training",
                recommendation: "",
              }) as InterviewCompleteInput,
            ),
          )}
          className="space-y-4"
          noValidate
        >
          <div className="space-y-1.5">
            <Label>Choose Department *</Label>
            <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  role="combobox"
                  aria-expanded={pickerOpen}
                  aria-invalid={!!errors.assignedDepartment}
                  className="h-auto min-h-9 w-full cursor-pointer justify-between whitespace-normal py-2 text-left font-normal"
                >
                  <span className={cn("break-words", !chosen && "text-muted-foreground")}>
                    {chosen || (deptsLoading ? "Loading departments…" : "Search and select a department…")}
                  </span>
                  <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-(--anchor-width) p-0">
                <Command>
                  <CommandInput placeholder="Search departments…" />
                  <CommandList className="max-h-64">
                    <CommandEmpty>No department found.</CommandEmpty>
                    <CommandGroup>
                      {deptNames.map((d) => (
                        <CommandItem
                          key={d}
                          value={d}
                          className="cursor-pointer"
                          onSelect={() => {
                            setValue("assignedDepartment", d, { shouldValidate: true });
                            setPickerOpen(false);
                          }}
                        >
                          <Check className={cn("h-4 w-4 shrink-0", chosen === d ? "opacity-100" : "opacity-0")} />
                          <span className="whitespace-normal break-words">{d}</span>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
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
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Select for Round 2"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
