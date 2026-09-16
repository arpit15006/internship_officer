"use client";

import { useEffect, useRef, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Check } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import {
  ADVERTISEMENT_STATUSES,
  DEPARTMENTS,
  createAdvertisementSchema,
  isoDate,
  type Advertisement,
  type CreateAdvertisementInput,
} from "@icmp/shared";

// On EDIT we relax the future-date rule (an already-published ad may legitimately
// keep a past interview date / deadline) — mirrors the backend updateAdvertisementSchema.
// On CREATE we keep the strict future-date validation.
const editAdvertisementSchema = createAdvertisementSchema.extend({
  interviewDate: isoDate,
  applicationDeadline: isoDate,
});

// Form values use the schema INPUT type (fields with .default() are optional
// on input but present on output). We submit the parsed output to the API.
type AdFormValues = z.input<typeof createAdvertisementSchema>;
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ApiError } from "@/lib/api";
import { useDepartments } from "@/lib/queries/misc";
import { AudienceTargeting } from "@/components/advertisements/audience-targeting";

const DRAFT_KEY = "icmp:ad-draft";

function FieldError({ msg }: { msg?: string }) {
  return msg ? <p className="text-xs text-destructive">{msg}</p> : null;
}

export function AdvertisementForm({
  mode,
  initial,
  submitting,
  onSubmit,
}: {
  mode: "create" | "edit";
  initial?: Advertisement;
  submitting: boolean;
  onSubmit: (values: CreateAdvertisementInput) => Promise<void>;
}) {
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const firstLoad = useRef(true);
  const schema = mode === "edit" ? editAdvertisementSchema : createAdvertisementSchema;

  // Departments come from the Admin-owned collection (dynamic), falling back to
  // the static list only if the API returns nothing.
  const { data: departmentsData } = useDepartments();

  const baseDefaults: AdFormValues = {
    department: initial?.department ?? "",
    placementDepartments:
      initial?.placementDepartments?.length
        ? initial.placementDepartments
        : initial?.department
          ? [initial.department]
          : [],
    targeting: initial?.targeting ?? { allInstitutes: false, institutes: [] },
    sendEmail: initial?.sendEmail ?? true,
    title: initial?.title ?? "",
    vacancy: initial?.vacancy ?? 1,
    minCGPA: initial?.minCGPA ?? null,
    stipend: initial?.stipend ?? "",
    duration: initial?.duration ?? "",
    requiredSkills: initial?.requiredSkills ?? [],
    description: initial?.description ?? "",
    responsibilities: initial?.responsibilities ?? "",
    eligibilityCriteria: initial?.eligibilityCriteria ?? "",
    interviewDate: initial?.interviewDate?.slice(0, 10) ?? "",
    interviewTime: initial?.interviewTime ?? "10:00",
    venue: initial?.venue ?? "",
    applicationDeadline: initial?.applicationDeadline?.slice(0, 10) ?? "",
    status: initial?.status ?? "Draft",
  };

  // Compute the INITIAL form values ONCE, merging any autosaved draft (create
  // mode only) synchronously — so the uncontrolled fields initialize with the
  // final value and we never call reset() after mount (which triggers Base UI's
  // "changing default value of an uncontrolled field" warning).
  const initialValues = useRef<AdFormValues>(
    (() => {
      if (mode !== "create" || typeof window === "undefined") return baseDefaults;
      try {
        const raw = window.localStorage.getItem(DRAFT_KEY);
        if (raw) {
          return { ...baseDefaults, ...JSON.parse(raw) };
        }
      } catch {
        /* ignore malformed draft */
      }
      return baseDefaults;
    })(),
  ).current;

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    control,
    formState: { errors },
  } = useForm<AdFormValues>({
    resolver: zodResolver(schema) as never,
    defaultValues: initialValues,
  });

  // Placement options: the 78 Admin-owned administrative departments — where
  // the internship actually happens. Multi-select; TEC later routes each
  // selected student to ONE of these after the interview.
  const fetchedDepts = (departmentsData ?? []).map((d) => d.name).filter(Boolean);
  const placementOptions = fetchedDepts.length ? fetchedDepts : [...DEPARTMENTS];
  const [placementSearch, setPlacementSearch] = useState("");
  const visiblePlacements = placementSearch.trim()
    ? placementOptions.filter((d) => d.toLowerCase().includes(placementSearch.trim().toLowerCase()))
    : placementOptions;

  // Notify once when a draft was restored (the values were already merged into
  // the form's initial state above — no reset() needed).
  useEffect(() => {
    if (mode === "create" && typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(DRAFT_KEY);
        if (raw) {
          JSON.parse(raw);
          toast.info("Restored an unsaved draft");
        }
      } catch {
        /* ignore malformed draft */
      }
    }
  }, [mode]);

  // Autosave draft to localStorage (debounced) — create mode only.
  // RHF's watch(callback) ignores the callback's return value, so we debounce
  // via a shared ref timer that is cleared on each change.
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (mode !== "create") return;
    const sub = watch((values) => {
      if (firstLoad.current) {
        firstLoad.current = false;
        return;
      }
      if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
      autosaveTimer.current = setTimeout(() => {
        localStorage.setItem(DRAFT_KEY, JSON.stringify(values));
        setSavedAt(new Date().toLocaleTimeString());
      }, 800);
    });
    return () => {
      sub.unsubscribe();
      if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, watch]);

  const [skillsInput, setSkillsInput] = useState("");
  const [durationMonths, setDurationMonths] = useState("");

  useEffect(() => {
    const src = initial || initialValues;
    if (src) {
      setSkillsInput((src.requiredSkills ?? []).join(", "));
      setDurationMonths(src.duration ? String(src.duration).replace(/[^0-9]/g, '') : '');
    }
  }, [initial, initialValues]);

  const submit = async (values: AdFormValues) => {
    try {
      // Schema parse fills defaults → produces the API output type.
      await onSubmit(schema.parse(values) as CreateAdvertisementInput);
      if (mode === "create") localStorage.removeItem(DRAFT_KEY);
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        for (const [field, msgs] of Object.entries(err.fieldErrors)) {
          setError(field as keyof AdFormValues, { message: msgs[0] });
        }
      }
      toast.error(err instanceof Error ? err.message : "Failed to save");
    }
  };

  return (
    <form onSubmit={handleSubmit(submit)} className="space-y-6" noValidate>
      <Card className="space-y-5 p-6">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="title">Internship Title *</Label>
            <Input id="title" placeholder="Frontend Intern" aria-invalid={!!errors.title} {...register("title")} />
            <FieldError msg={errors.title?.message} />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label>Placement Departments *</Label>
            <p className="text-xs text-muted-foreground">
              Where the internship/training will happen — select one or more. After the interview, each
              selected student is routed to ONE of these.
            </p>
            <Controller
              control={control}
              name="placementDepartments"
              render={({ field }) => {
                const selected: string[] = field.value ?? [];
                return (
                  <div className="rounded-lg border border-border p-3 space-y-2">
                    <Input
                      value={placementSearch}
                      onChange={(e) => setPlacementSearch(e.target.value)}
                      placeholder="Search departments…"
                      className="h-8 text-sm"
                    />
                    <div className="max-h-44 overflow-y-auto space-y-0.5 pr-1">
                      {visiblePlacements.map((d) => (
                        <label key={d} className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-sm hover:bg-muted/60">
                          <input
                            type="checkbox"
                            checked={selected.includes(d)}
                            onChange={(e) =>
                              field.onChange(
                                e.target.checked ? [...selected, d] : selected.filter((x) => x !== d),
                              )
                            }
                            className="h-4 w-4 cursor-pointer accent-primary"
                          />
                          {d}
                        </label>
                      ))}
                      {visiblePlacements.length === 0 ? (
                        <p className="px-2 py-3 text-center text-xs text-muted-foreground">No matches.</p>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {selected.length ? `Selected: ${selected.join(", ")}` : "None selected yet"}
                    </p>
                  </div>
                );
              }}
            />
            <FieldError msg={(errors.placementDepartments as { message?: string } | undefined)?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="vacancy">Vacancy *</Label>
            <Input id="vacancy" type="number" min={1} aria-invalid={!!errors.vacancy} {...register("vacancy")} />
            <FieldError msg={errors.vacancy?.message} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="minCGPA">Minimum CGPA</Label>
            <Input
              id="minCGPA"
              type="number"
              step="0.01"
              min={0}
              max={10}
              placeholder="Leave blank for no CGPA bar"
              aria-invalid={!!errors.minCGPA}
              {...register("minCGPA", { setValueAs: (v) => (v === "" || v === null ? null : Number(v)) })}
            />
            <FieldError msg={errors.minCGPA?.message} />
            <p className="text-xs text-muted-foreground">
              Applicants below this cannot submit. Checked against the CGPA the student declares.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="stipend">Stipend</Label>
            <Input id="stipend" placeholder="₹15,000/mo" {...register("stipend")} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="duration">Duration (Months)</Label>
            <div className="flex items-center gap-2">
              <Input
                id="duration"
                type="number"
                min={1}
                placeholder="3"
                value={durationMonths}
                onChange={(e) => {
                  const val = e.target.value;
                  setDurationMonths(val);
                  setValue("duration", val ? `${val} Months` : "", { shouldDirty: true });
                }}
              />
              <span className="text-sm text-muted-foreground whitespace-nowrap">Months</span>
            </div>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="skills">Required Skills (comma separated)</Label>
            <Input
              id="skills"
              placeholder="React, TypeScript, Node.js"
              value={skillsInput}
              onChange={(e) => {
                const val = e.target.value;
                setSkillsInput(val);
                setValue(
                  "requiredSkills",
                  val.split(",").map((s) => s.trim()).filter(Boolean),
                  { shouldDirty: true },
                );
              }}
            />
          </div>
        </div>
      </Card>

      <Card className="space-y-5 p-6">
        <div className="space-y-1.5">
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" rows={4} placeholder="Role overview…" {...register("description")} />
          <FieldError msg={errors.description?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="responsibilities">Responsibilities</Label>
          <Textarea id="responsibilities" rows={3} {...register("responsibilities")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="eligibilityCriteria">Eligibility Criteria</Label>
          <Textarea id="eligibilityCriteria" rows={3} {...register("eligibilityCriteria")} />
        </div>
      </Card>

      <Card className="space-y-5 p-6">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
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
            <FieldError msg={errors.interviewDate?.message} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="interviewTime">Interview Time *</Label>
            <Input id="interviewTime" type="time" {...register("interviewTime")} />
            <FieldError msg={errors.interviewTime?.message} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="venue">Venue</Label>
            <Input id="venue" placeholder="Seminar Hall A" {...register("venue")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="applicationDeadline">Application Deadline *</Label>
            <Controller
              control={control}
              name="applicationDeadline"
              render={({ field }) => (
                <DatePicker
                  value={field.value || ""}
                  onChange={field.onChange}
                  placeholder="Select date…"
                />
              )}
            />
            <FieldError msg={errors.applicationDeadline?.message} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="status">Status</Label>
            <Select
              defaultValue={initialValues.status}
              onValueChange={(v) => setValue("status", v as (typeof ADVERTISEMENT_STATUSES)[number], { shouldDirty: true })}
            >
              <SelectTrigger id="status"><SelectValue /></SelectTrigger>
              <SelectContent>
                {ADVERTISEMENT_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {/* Email notification — audience targeting + send toggle. Visibility in the
          Student Portal is NOT affected (every student sees every ad). */}
      <Card className="space-y-4 p-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold">Email Notification</h3>
            <p className="text-xs text-muted-foreground">
              One email per selected group (institute / department alias) when the ad is published.
            </p>
          </div>
          <Controller
            control={control}
            name="sendEmail"
            render={({ field }) => (
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={field.value ?? true}
                  onChange={(e) => field.onChange(e.target.checked)}
                  className="h-4 w-4 cursor-pointer accent-primary"
                />
                Send email
              </label>
            )}
          />
        </div>
        {watch("sendEmail") !== false ? (
          <Controller
            control={control}
            name="targeting"
            render={({ field }) => (
              <AudienceTargeting
                value={field.value as Parameters<typeof AudienceTargeting>[0]["value"]}
                onChange={field.onChange}
              />
            )}
          />
        ) : (
          <p className="rounded-md bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            Email off — the ad will only be published in the portal, no mail will be sent.
          </p>
        )}
      </Card>

      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {mode === "create" && savedAt ? (
            <><Check className="h-3.5 w-3.5 text-success" /> Draft autosaved at {savedAt}</>
          ) : null}
        </span>
        <Button type="submit" className="cursor-pointer" disabled={submitting}>
          {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</> : mode === "create" ? "Create Advertisement" : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}
