"use client";

import { Loader2 } from "lucide-react";
import { useState, type ReactNode } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { humanize } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Every destructive action goes through this: consequence stated in plain language,
 * reason required where the API requires one, and an optional typed confirmation for the
 * highest blast radius (campaign send). UI doc §0.6.
 */

export type ConfirmResult = {
  reason?: string;
  note?: string;
  checkbox?: boolean;
};

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive = false,
  pending = false,
  onConfirm,
  reasonOptions,
  reasonLabel = "Reason",
  reasonRequired = true,
  noteLabel = "Note",
  notePlaceholder,
  noteMax = 300,
  showNote = false,
  checkboxLabel,
  checkboxDefault = false,
  /** When set, the confirm button stays disabled until this exact string is typed. */
  typeToConfirm,
  typeToConfirmLabel,
  extra,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  pending?: boolean;
  onConfirm: (result: ConfirmResult) => void;
  reasonOptions?: readonly string[];
  reasonLabel?: string;
  reasonRequired?: boolean;
  noteLabel?: string;
  notePlaceholder?: string;
  noteMax?: number;
  showNote?: boolean;
  checkboxLabel?: string;
  checkboxDefault?: boolean;
  typeToConfirm?: string;
  typeToConfirmLabel?: string;
  extra?: ReactNode;
}) {
  const [reason, setReason] = useState<string>("");
  const [note, setNote] = useState("");
  const [checked, setChecked] = useState(checkboxDefault);
  const [typed, setTyped] = useState("");
  const [wasOpen, setWasOpen] = useState(open);

  // Reset on the closed-to-open transition, adjusted during render rather than in an
  // effect. A stale reason carried into a second suspension would be a real problem.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setReason("");
      setNote("");
      setChecked(checkboxDefault);
      setTyped("");
    }
  }

  const reasonMissing = Boolean(reasonOptions) && reasonRequired && !reason;
  const typeMismatch = Boolean(typeToConfirm) && typed.trim() !== typeToConfirm;
  const blocked = pending || reasonMissing || typeMismatch;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-lg">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2 text-sm">{description}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-4">
          {extra}

          {reasonOptions ? (
            <div className="space-y-2">
              <Label htmlFor="confirm-reason">
                {reasonLabel}
                {reasonRequired ? <span className="text-danger"> *</span> : null}
              </Label>
              <Select value={reason} onValueChange={setReason}>
                <SelectTrigger id="confirm-reason" className="w-full">
                  <SelectValue placeholder="Select a reason" />
                </SelectTrigger>
                <SelectContent>
                  {reasonOptions.map((r) => (
                    <SelectItem key={r} value={r}>
                      {humanize(r)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          {showNote ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="confirm-note">{noteLabel}</Label>
                <span className="text-muted-foreground tabular text-xs">
                  {note.length}/{noteMax}
                </span>
              </div>
              <Textarea
                id="confirm-note"
                value={note}
                maxLength={noteMax}
                placeholder={notePlaceholder}
                onChange={(e) => setNote(e.target.value)}
                className="min-h-20 resize-none"
              />
            </div>
          ) : null}

          {checkboxLabel ? (
            <div className="flex items-start gap-2">
              <Checkbox
                id="confirm-checkbox"
                checked={checked}
                onCheckedChange={(v) => setChecked(v === true)}
              />
              <Label htmlFor="confirm-checkbox" className="text-sm leading-snug font-normal">
                {checkboxLabel}
              </Label>
            </div>
          ) : null}

          {typeToConfirm ? (
            <div className="space-y-2">
              <Label htmlFor="confirm-type">
                {typeToConfirmLabel ?? `Type ${typeToConfirm} to confirm`}
              </Label>
              <Input
                id="confirm-type"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={typeToConfirm}
                autoComplete="off"
                className="tabular"
              />
            </div>
          ) : null}
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={blocked}
            className={cn(
              destructive &&
                "bg-destructive text-destructive-foreground hover:bg-destructive/90",
            )}
            onClick={(e) => {
              e.preventDefault();
              onConfirm({
                reason: reason || undefined,
                note: note.trim() || undefined,
                checkbox: checked,
              });
            }}
          >
            {pending ? <Loader2 className="size-4 animate-spin" /> : null}
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
