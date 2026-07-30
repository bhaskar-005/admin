"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronDownIcon,
  ChevronUpIcon,
  GlobeIcon,
  MoreHorizontalIcon,
  PlusIcon,
} from "lucide-react";
import { parseAsString, useQueryStates } from "nuqs";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTable, type Column } from "@/components/data-table";
import { FilterBar } from "@/components/filter-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  createLanguage,
  deleteLanguage,
  listLanguages,
  reorderLanguages,
  updateLanguage,
} from "@/lib/api/endpoints/content";
import { errorCode, errorMessage } from "@/lib/api/errors";
import { keys } from "@/lib/api/keys";
import type { Language } from "@/lib/api/types";
import { num } from "@/lib/format";

export default function LanguagesPage() {
  const queryClient = useQueryClient();

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Language | null>(null);
  const [deleting, setDeleting] = useState<Language | null>(null);

  const [q, setQ] = useQueryStates({
    q: parseAsString.withDefault(""),
    active: parseAsString,
  });

  const active = q.active === null ? undefined : q.active === "true";

  const languages = useQuery({
    queryKey: keys.content.languages(q.q || undefined, active),
    queryFn: () => listLanguages(q.q || undefined, active),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: keys.content.all });
    void queryClient.invalidateQueries({ queryKey: keys.audit.all });
  };

  const toggleActive = useMutation({
    mutationFn: (vars: { code: string; active: boolean }) =>
      updateLanguage(vars.code, { active: vars.active }),
    onSuccess: (l) => {
      toast.success(`${l.name} ${l.active ? "activated" : "deactivated"}`, {
        description: "Picker updated. Existing selections are untouched.",
      });
      invalidate();
    },
    onError: (err) => {
      toast.error(errorMessage(err));
      invalidate();
    },
  });

  const remove = useMutation({
    mutationFn: (code: string) => deleteLanguage(code),
    onSuccess: () => {
      setDeleting(null);
      toast.success("Language deleted");
      invalidate();
    },
    onError: (err) => {
      setDeleting(null);
      toast.info(errorMessage(err));
      invalidate();
    },
  });

  const reorder = useMutation({
    mutationFn: (codes: string[]) => reorderLanguages(codes),
    onSuccess: () => {
      toast.success("Order updated");
      invalidate();
    },
    onError: (err) => {
      toast.info(errorMessage(err));
      invalidate();
    },
  });

  const rows = languages.data ?? [];

  const move = (index: number, dir: "up" | "down") => {
    const codes = rows.map((l) => l.code);
    const to = dir === "up" ? index - 1 : index + 1;
    [codes[index], codes[to]] = [codes[to]!, codes[index]!];
    reorder.mutate(codes);
  };

  const columns: Column<Language>[] = [
    {
      id: "order",
      header: "Order",
      className: "w-24",
      hideable: false,
      cell: (l) => {
        const i = rows.findIndex((x) => x.code === l.code);
        return (
          // Keyboard equivalent to dragging, because drag-only is inaccessible.
          <div className="flex items-center">
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              disabled={i === 0 || reorder.isPending}
              onClick={() => move(i, "up")}
              aria-label={`Move ${l.name} up`}
            >
              <ChevronUpIcon className="size-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              disabled={i === rows.length - 1 || reorder.isPending}
              onClick={() => move(i, "down")}
              aria-label={`Move ${l.name} down`}
            >
              <ChevronDownIcon className="size-3.5" />
            </Button>
          </div>
        );
      },
    },
    {
      id: "code",
      header: "Code",
      className: "w-20",
      cell: (l) => (
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge variant="outline" className="font-mono">
              {l.code}
            </Badge>
          </TooltipTrigger>
          <TooltipContent>
            Immutable. User rows reference this code, so it cannot be changed.
          </TooltipContent>
        </Tooltip>
      ),
    },
    {
      id: "name",
      header: "Name",
      sticky: true,
      hideable: false,
      className: "min-w-[160px] font-medium",
      cell: (l) => l.name,
    },
    {
      id: "nativeName",
      header: "Native name",
      className: "text-base",
      cell: (l) => l.nativeName ?? <span className="text-muted-foreground text-sm">—</span>,
    },
    {
      id: "usage",
      header: "Selected by",
      className: "tabular whitespace-nowrap",
      cell: (l) =>
        l.usageCount === 0 ? (
          <span className="text-muted-foreground">Not used</span>
        ) : (
          `${num(l.usageCount)} users`
        ),
    },
    {
      id: "status",
      header: "Active",
      className: "w-20",
      cell: (l) => (
        <Switch
          checked={l.active}
          disabled={toggleActive.isPending}
          onCheckedChange={(v) => toggleActive.mutate({ code: l.code, active: v })}
          aria-label={`${l.active ? "Deactivate" : "Activate"} ${l.name}`}
        />
      ),
    },
    {
      id: "actions",
      header: "",
      hideable: false,
      className: "w-10",
      cell: (l) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-7">
              <MoreHorizontalIcon className="size-4" />
              <span className="sr-only">Actions</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setEditing(l)}>Edit</DropdownMenuItem>
            {l.usageCount > 0 ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <div>
                    <DropdownMenuItem disabled className="text-muted-foreground">
                      Delete
                    </DropdownMenuItem>
                  </div>
                </TooltipTrigger>
                <TooltipContent className="max-w-56">
                  {num(l.usageCount)} users have selected this. Deactivate it instead.
                </TooltipContent>
              </Tooltip>
            ) : (
              <DropdownMenuItem variant="destructive" onClick={() => setDeleting(l)}>
                Delete
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  const hasFilters = Boolean(q.q || q.active !== null);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterBar
          search={{
            value: q.q,
            onChange: (v) => void setQ({ q: v || null }),
            placeholder: "Search name, code or native name",
          }}
          chips={
            q.active !== null
              ? [
                  {
                    key: "active",
                    label: q.active === "true" ? "Active only" : "Inactive only",
                    onRemove: () => void setQ({ active: null }),
                  },
                ]
              : []
          }
          onClearAll={hasFilters ? () => void setQ({ q: null, active: null }) : undefined}
        >
          <Select
            value={q.active ?? "all"}
            onValueChange={(v) => void setQ({ active: v === "all" ? null : v })}
          >
            <SelectTrigger size="sm" className="h-9 w-[130px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="true">Active</SelectItem>
              <SelectItem value="false">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </FilterBar>

        <Button onClick={() => setCreating(true)}>
          <PlusIcon className="size-4" />
          Add language
        </Button>
      </div>

      {/* Not paginated on purpose: the whole bounded list is needed to reorder it. */}
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(l) => l.code}
        isLoading={languages.isLoading}
        isFetching={languages.isFetching && !languages.isLoading}
        error={languages.error}
        onRetry={() => void languages.refetch()}
        empty={{
          icon: GlobeIcon,
          title: hasFilters ? "No languages match" : "No languages yet",
          description: hasFilters
            ? "Try clearing the search."
            : "Add the languages users can pick during onboarding.",
        }}
      />

      <p className="text-muted-foreground text-xs">
        The full list is shown so it can be reordered in one view. Order here is the order in
        the onboarding picker.
      </p>

      <LanguageDialog open={creating} onOpenChange={setCreating} onDone={invalidate} />
      <LanguageDialog
        open={editing !== null}
        onOpenChange={(v) => !v && setEditing(null)}
        language={editing ?? undefined}
        onDone={invalidate}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(v) => !v && setDeleting(null)}
        title={`Delete ${deleting?.name}?`}
        confirmLabel="Delete language"
        destructive
        pending={remove.isPending}
        description={
          <p>
            No users have selected this language, so nothing is lost. It will disappear from
            the onboarding picker.
          </p>
        }
        onConfirm={() => deleting && remove.mutate(deleting.code)}
      />
    </>
  );
}

function LanguageDialog({
  open,
  onOpenChange,
  language,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  language?: Language;
  onDone: () => void;
}) {
  const isEdit = Boolean(language);
  const [code, setCode] = useState(language?.code ?? "");
  const [name, setName] = useState(language?.name ?? "");
  const [nativeName, setNativeName] = useState(language?.nativeName ?? "");
  const [active, setActive] = useState(language?.active ?? true);
  const [codeError, setCodeError] = useState<string | null>(null);

  const [lastCode, setLastCode] = useState<string | undefined>(language?.code);
  if (open && language?.code !== lastCode) {
    setLastCode(language?.code);
    setCode(language?.code ?? "");
    setName(language?.name ?? "");
    setNativeName(language?.nativeName ?? "");
    setActive(language?.active ?? true);
    setCodeError(null);
  }

  const save = useMutation({
    mutationFn: async () => {
      if (isEdit && language) {
        return updateLanguage(language.code, {
          name,
          nativeName: nativeName || null,
          active,
        });
      }
      return createLanguage({ code, name, nativeName: nativeName || null });
    },
    onSuccess: () => {
      onOpenChange(false);
      toast.success(isEdit ? "Language updated" : "Language added", {
        description: "The onboarding picker is updated.",
      });
      onDone();
    },
    onError: (err) => {
      // A taken code is a field-level error, not a toast.
      if (errorCode(err) === "CONTENT_CODE_TAKEN") setCodeError(errorMessage(err));
      else toast.error(errorMessage(err));
    },
  });

  const codeValid = /^[a-z]{2,5}$/.test(code.trim().toLowerCase());
  const blocked = save.isPending || !name.trim() || (!isEdit && !codeValid);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? `Edit ${language?.name}` : "Add language"}</DialogTitle>
          <DialogDescription>
            Shown in the onboarding Languages picker.
          </DialogDescription>
        </DialogHeader>

        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="lang-code">Code</FieldLabel>
            {isEdit ? (
              <>
                <Input id="lang-code" value={code} readOnly disabled className="font-mono" />
                <FieldDescription>
                  Immutable. User rows reference this code.
                </FieldDescription>
              </>
            ) : (
              <>
                <Input
                  id="lang-code"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.toLowerCase());
                    setCodeError(null);
                  }}
                  placeholder="ta"
                  maxLength={5}
                  className="font-mono"
                  aria-invalid={Boolean(codeError) || (code.length > 0 && !codeValid)}
                />
                <FieldDescription className={codeError ? "text-danger-fg" : undefined}>
                  {codeError ??
                    "A BCP 47 tag such as hi or ta, 2 to 5 lowercase letters. Cannot be changed later."}
                </FieldDescription>
              </>
            )}
          </Field>

          <Field>
            <FieldLabel htmlFor="lang-name">English name</FieldLabel>
            <Input
              id="lang-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Tamil"
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="lang-native">Native name</FieldLabel>
            <Input
              id="lang-native"
              value={nativeName}
              onChange={(e) => setNativeName(e.target.value)}
              placeholder="தமிழ்"
              className="text-base"
            />
            <FieldDescription>
              Shown next to the English name in both apps. Optional.
            </FieldDescription>
          </Field>

          {isEdit ? (
            <Field orientation="horizontal">
              <Switch id="lang-active" checked={active} onCheckedChange={setActive} />
              <FieldLabel htmlFor="lang-active" className="font-normal">
                Active in the onboarding picker
              </FieldLabel>
            </Field>
          ) : null}
        </FieldGroup>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => save.mutate()} disabled={blocked}>
            {isEdit ? "Save changes" : "Add language"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
