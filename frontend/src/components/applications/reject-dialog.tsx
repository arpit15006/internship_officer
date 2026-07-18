"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { REJECTION_REASONS, type RejectInput, type RejectionReason } from "@icmp/shared";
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
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/**
 * Mandatory-reason rejection dialog. The reason is required and stored
 * permanently; an optional detail can be added.
 */
export function RejectDialog({
  open,
  onOpenChange,
  count = 1,
  loading,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  count?: number;
  loading?: boolean;
  onConfirm: (input: RejectInput) => void;
}) {
  const [reason, setReason] = useState<RejectionReason | "">("");
  const [detail, setDetail] = useState("");
  const [notifyStudent, setNotifyStudent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isSingle = count <= 1;

  const submit = () => {
    if (!reason) {
      setError("A rejection reason is required.");
      return;
    }
    onConfirm({ reason, detail, notifyStudent: isSingle ? notifyStudent : false });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) {
          setReason("");
          setDetail("");
          setNotifyStudent(false);
          setError(null);
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reject {count > 1 ? `${count} applications` : "application"}</DialogTitle>
          <DialogDescription>
            A reason is mandatory and stored permanently in the audit trail.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="reason">Reason *</Label>
            <Select
              value={reason}
              onValueChange={(v) => {
                setReason(v as RejectionReason);
                setError(null);
              }}
            >
              <SelectTrigger id="reason" aria-invalid={!!error}>
                <SelectValue placeholder="Select a reason" />
              </SelectTrigger>
              <SelectContent>
                {REJECTION_REASONS.map((r) => (
                  <SelectItem key={r} value={r}>{r}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {error ? <p className="text-xs text-destructive">{error}</p> : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="detail">Additional detail (optional)</Label>
            <Textarea
              id="detail"
              rows={3}
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              placeholder="Add context for this decision…"
            />
          </div>

          {isSingle ? (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-[var(--radius)] border border-border bg-muted/40 p-3">
              <Checkbox
                checked={notifyStudent}
                onCheckedChange={(v) => setNotifyStudent(v === true)}
                className="mt-0.5"
              />
              <span className="text-sm">
                <span className="font-medium text-foreground">Email the student automatically</span>
                <span className="block text-xs text-muted-foreground">
                  Sends the rejection email to the candidate.
                </span>
              </span>
            </label>
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="outline" className="cursor-pointer" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="destructive" className="cursor-pointer" disabled={loading} onClick={submit}>
            {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Rejecting…</> : "Reject"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
