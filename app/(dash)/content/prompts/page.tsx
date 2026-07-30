"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangleIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  GripVerticalIcon,
  MessageSquareQuoteIcon,
  MoreHorizontalIcon,
  PlusIcon,
} from "lucide-react";
import { parseAsString, useQueryStates } from "nuqs";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTable, type Column } from "@/components/data-table";
import { FilterBar } from "@/components/filter-bar";
import { StatusBadge } from "@/components/status-badge";
import { ErrorState } from "@/components/states";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  createPrompt,
  deletePrompt,
  listPrompts,
  promptCategories,
  reorderPrompts,
  updatePrompt,
} from "@/lib/api/endpoints/content";
import { errorMessage } from "@/lib/api/errors";
import { keys } from "@/lib/api/keys";
import type { Prompt } from "@/lib/api/types";
import { num, relative } from "@/lib/format";
import { cn } from "@/lib/utils";

const TEXT_MIN = 3;
const TEXT_MAX = 80;

export default function PromptsPage() {
  const queryClient = useQueryClient();

  const [view, setView] = useState<"table" | "grouped">("table");
  const [editing, setEditing] = useState<Prompt | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Prompt | null>(null);

  const [q, setQ] = useQueryStates({
    q: parseAsString.withDefault(""),
    category: parseAsString,
    active: parseAsString,
  });

  const filters = useMemo(
    () => ({
      q: q.q || undefined,
      category: q.category ?? undefined,
      active: q.active === null ? undefined : q.active === "true",
    }),
    [q],
  );

  const prompts = useQuery({
    queryKey: keys.content.prompts(filters),
    queryFn: () => listPrompts(filters),
  });

  const categories = useQuery({
    queryKey: keys.content.promptCategories,
    queryFn: promptCategories,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: keys.content.all });
    void queryClient.invalidateQueries({ queryKey: keys.audit.all });
  };

  const toggleActive = useMutation({
    mutationFn: (vars: { id: string; active: boolean }) =>
      updatePrompt(vars.id, { active: vars.active }),
    onSuccess: (p) => {
      toast.success(p.active ? "Prompt activated" : "Prompt deactivated", {
        description: "Picker updated. Existing answers are untouched.",
      });
      invalidate();
    },
    onError: (err) => {
      toast.error(errorMessage(err));
      invalidate();
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => deletePrompt(id),
    onSuccess: () => {
      setDeleting(null);
      toast.success("Prompt deleted");
      invalidate();
    },
    onError: (err) => {
      setDeleting(null);
      // Another admin may have answered it in between. Information, not an error.
      toast.info(errorMessage(err));
      invalidate();
    },
  });

  const reorder = useMutation({
    mutationFn: (ids: string[]) => reorderPrompts(ids),
    onSuccess: () => {
      toast.success("Order updated");
      invalidate();
    },
    onError: (err) => {
      toast.info(errorMessage(err));
      invalidate();
    },
  });

  const columns: Column<Prompt>[] = [
    {
      id: "order",
      header: "#",
      className: "w-12 text-muted-foreground tabular text-xs",
      cell: (p) => p.sortOrder,
    },
    {
      id: "text",
      header: "Prompt",
      sticky: true,
      hideable: false,
      className: "min-w-[280px] font-medium",
      cell: (p) => p.text,
    },
    {
      id: "category",
      header: "Category",
      cell: (p) => (
        <Badge variant="secondary" className="font-normal">
          {p.category}
        </Badge>
      ),
    },
    {
      id: "usage",
      header: "Used by",
      className: "tabular whitespace-nowrap",
      cell: (p) =>
        p.usageCount === 0 ? (
          <span className="text-muted-foreground">Not used</span>
        ) : (
          <span>{num(p.usageCount)} users</span>
        ),
    },
    {
      id: "status",
      header: "Active",
      className: "w-20",
      cell: (p) => (
        // Deactivate is the safe operation, so it is one click.
        <Switch
          checked={p.active}
          disabled={toggleActive.isPending}
          onCheckedChange={(v) => toggleActive.mutate({ id: p.id, active: v })}
          aria-label={`${p.active ? "Deactivate" : "Activate"} ${p.text}`}
        />
      ),
    },
    {
      id: "updated",
      header: "Updated",
      className: "text-muted-foreground text-xs whitespace-nowrap",
      cell: (p) => relative(p.updatedAt),
    },
    {
      id: "actions",
      header: "",
      hideable: false,
      className: "w-10",
      cell: (p) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-7">
              <MoreHorizontalIcon className="size-4" />
              <span className="sr-only">Actions</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setEditing(p)}>Edit</DropdownMenuItem>
            <DeleteMenuItem prompt={p} onDelete={() => setDeleting(p)} />
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  const grouped = useMemo(() => {
    const map = new Map<string, Prompt[]>();
    for (const p of prompts.data ?? []) {
      map.set(p.category, [...(map.get(p.category) ?? []), p]);
    }
    return [...map.entries()];
  }, [prompts.data]);

  const hasFilters = Boolean(q.q || q.category || q.active !== null);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterBar
          search={{
            value: q.q,
            onChange: (v) => void setQ({ q: v || null }),
            placeholder: "Search prompt text",
          }}
          chips={[
            ...(q.category
              ? [
                  {
                    key: "cat",
                    label: `Category: ${q.category}`,
                    onRemove: () => void setQ({ category: null }),
                  },
                ]
              : []),
            ...(q.active !== null
              ? [
                  {
                    key: "active",
                    label: q.active === "true" ? "Active only" : "Inactive only",
                    onRemove: () => void setQ({ active: null }),
                  },
                ]
              : []),
          ]}
          onClearAll={
            hasFilters ? () => void setQ({ q: null, category: null, active: null }) : undefined
          }
        >
          <Select
            value={q.category ?? "all"}
            onValueChange={(v) => void setQ({ category: v === "all" ? null : v })}
          >
            <SelectTrigger size="sm" className="h-9 w-[170px]">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.data?.map((c) => (
                <SelectItem key={c.category} value={c.category}>
                  {c.category} ({c.activeCount}/{c.count})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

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

        <div className="flex items-center gap-2">
          <ToggleGroup
            type="single"
            value={view}
            onValueChange={(v) => v && setView(v as "table" | "grouped")}
            variant="outline"
            size="sm"
          >
            <ToggleGroupItem value="table" className="px-3">
              Table
            </ToggleGroupItem>
            <ToggleGroupItem value="grouped" className="px-3">
              Reorder
            </ToggleGroupItem>
          </ToggleGroup>

          <Button onClick={() => setCreating(true)}>
            <PlusIcon className="size-4" />
            Add prompt
          </Button>
        </div>
      </div>

      {view === "table" ? (
        <DataTable
          columns={columns}
          rows={prompts.data ?? []}
          rowKey={(p) => p.id}
          isLoading={prompts.isLoading}
          isFetching={prompts.isFetching && !prompts.isLoading}
          error={prompts.error}
          onRetry={() => void prompts.refetch()}
          empty={{
            icon: MessageSquareQuoteIcon,
            title: hasFilters ? "No prompts match these filters" : "No prompts yet",
            description: hasFilters
              ? "Try clearing the search or the category filter."
              : "Add the first onboarding prompt.",
            action: (
              <Button size="sm" onClick={() => setCreating(true)}>
                Add prompt
              </Button>
            ),
          }}
        />
      ) : prompts.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : prompts.error ? (
        <ErrorState error={prompts.error} onRetry={() => void prompts.refetch()} />
      ) : (
        <Accordion
          type="multiple"
          defaultValue={grouped.map(([c]) => c)}
          className="bg-card rounded-lg border px-3"
        >
          {grouped.map(([category, items]) => (
            <AccordionItem key={category} value={category}>
              <AccordionTrigger className="hover:no-underline">
                <span className="flex items-center gap-2">
                  {category}
                  <Badge variant="secondary" className="font-normal">
                    {items.length}
                  </Badge>
                </span>
              </AccordionTrigger>
              <AccordionContent className="space-y-1.5 pb-3">
                {items.map((p, i) => (
                  <ReorderRow
                    key={p.id}
                    prompt={p}
                    isFirst={i === 0}
                    isLast={i === items.length - 1}
                    pending={reorder.isPending}
                    onMove={(dir) => {
                      const ids = items.map((x) => x.id);
                      const from = i;
                      const to = dir === "up" ? i - 1 : i + 1;
                      [ids[from], ids[to]] = [ids[to]!, ids[from]!];
                      reorder.mutate(ids);
                    }}
                  />
                ))}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}

      <PromptDialog
        open={creating}
        onOpenChange={setCreating}
        categories={categories.data?.map((c) => c.category) ?? []}
        onDone={invalidate}
      />
      <PromptDialog
        open={editing !== null}
        onOpenChange={(v) => !v && setEditing(null)}
        prompt={editing ?? undefined}
        categories={categories.data?.map((c) => c.category) ?? []}
        onDone={invalidate}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(v) => !v && setDeleting(null)}
        title="Delete this prompt?"
        confirmLabel="Delete prompt"
        destructive
        pending={remove.isPending}
        description={
          <>
            <p>“{deleting?.text}”</p>
            <p>
              No users have answered it, so nothing is lost. This cannot be undone, but you
              can add it again.
            </p>
          </>
        }
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </>
  );
}

/** Delete is disabled when in use, with the reason in the tooltip rather than on click. */
function DeleteMenuItem({
  prompt,
  onDelete,
}: {
  prompt: Prompt;
  onDelete: () => void;
}) {
  if (prompt.usageCount > 0) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <div>
            <DropdownMenuItem disabled className="text-muted-foreground">
              Delete
            </DropdownMenuItem>
          </div>
        </TooltipTrigger>
        <TooltipContent className="max-w-56">
          {num(prompt.usageCount)} users have answered this. Deactivate it instead.
        </TooltipContent>
      </Tooltip>
    );
  }
  return (
    <DropdownMenuItem variant="destructive" onClick={onDelete}>
      Delete
    </DropdownMenuItem>
  );
}

function ReorderRow({
  prompt,
  isFirst,
  isLast,
  pending,
  onMove,
}: {
  prompt: Prompt;
  isFirst: boolean;
  isLast: boolean;
  pending: boolean;
  onMove: (dir: "up" | "down") => void;
}) {
  return (
    <div
      className={cn(
        "bg-background flex items-center gap-2 rounded-md border p-2",
        !prompt.active && "opacity-60",
      )}
    >
      <GripVerticalIcon className="text-muted-foreground size-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate text-sm">{prompt.text}</span>
      {!prompt.active ? <StatusBadge status="inactive" className="text-[10px]" /> : null}
      <span className="text-muted-foreground tabular shrink-0 text-xs">
        {num(prompt.usageCount)}
      </span>
      {/* Keyboard equivalent to dragging, because drag-only is inaccessible. */}
      <div className="flex shrink-0">
        <Button
          variant="ghost"
          size="icon"
          className="size-7"
          disabled={isFirst || pending}
          onClick={() => onMove("up")}
          aria-label={`Move ${prompt.text} up`}
        >
          <ChevronUpIcon className="size-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-7"
          disabled={isLast || pending}
          onClick={() => onMove("down")}
          aria-label={`Move ${prompt.text} down`}
        >
          <ChevronDownIcon className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}

function PromptDialog({
  open,
  onOpenChange,
  prompt,
  categories,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prompt?: Prompt;
  categories: string[];
  onDone: () => void;
}) {
  const isEdit = Boolean(prompt);
  const [text, setText] = useState(prompt?.text ?? "");
  const [category, setCategory] = useState(prompt?.category ?? categories[0] ?? "");
  const [newCategory, setNewCategory] = useState("");
  const [active, setActive] = useState(prompt?.active ?? true);
  const [touchedText, setTouchedText] = useState(false);

  // Reset whenever the dialog opens for a different prompt.
  const [lastId, setLastId] = useState<string | undefined>(prompt?.id);
  if (open && prompt?.id !== lastId) {
    setLastId(prompt?.id);
    setText(prompt?.text ?? "");
    setCategory(prompt?.category ?? categories[0] ?? "");
    setActive(prompt?.active ?? true);
    setNewCategory("");
    setTouchedText(false);
  }

  const save = useMutation({
    mutationFn: async () => {
      const resolvedCategory = category === "__new" ? newCategory.trim() : category;
      if (isEdit && prompt) {
        return updatePrompt(prompt.id, { text, category: resolvedCategory, active });
      }
      return createPrompt({ text, category: resolvedCategory });
    },
    onSuccess: () => {
      onOpenChange(false);
      toast.success(isEdit ? "Prompt updated" : "Prompt added", {
        description: "The onboarding picker is updated.",
      });
      onDone();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const tooShort = text.trim().length > 0 && text.trim().length < TEXT_MIN;
  const resolvedCategory = category === "__new" ? newCategory.trim() : category;
  const blocked =
    save.isPending || text.trim().length < TEXT_MIN || !resolvedCategory || tooShort;

  // The warning that makes this screen safe. Editing wording rewrites history.
  const textChanged = isEdit && touchedText && text !== prompt?.text;
  const showRewriteWarning = textChanged && (prompt?.usageCount ?? 0) > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit prompt" : "Add prompt"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Shown above the answer on every profile that uses it."
              : "This appears in the onboarding prompt picker."}
          </DialogDescription>
        </DialogHeader>

        <FieldGroup>
          {showRewriteWarning ? (
            <Alert variant="destructive">
              <AlertTriangleIcon />
              <AlertTitle>This rewrites existing answers</AlertTitle>
              <AlertDescription>
                {num(prompt!.usageCount)} users have already answered this prompt. Editing the
                wording changes the question shown above their existing answers. For a real
                rewording, deactivate this prompt and add a new one instead.
              </AlertDescription>
            </Alert>
          ) : null}

          <Field>
            <div className="flex items-center justify-between">
              <FieldLabel htmlFor="prompt-text">Prompt text</FieldLabel>
              <span className="text-muted-foreground tabular text-xs">
                {text.length}/{TEXT_MAX}
              </span>
            </div>
            <Textarea
              id="prompt-text"
              value={text}
              maxLength={TEXT_MAX}
              onChange={(e) => {
                setText(e.target.value);
                setTouchedText(true);
              }}
              placeholder="The way to win me over is"
              className="min-h-16 resize-none"
              aria-invalid={tooShort}
            />
            <FieldDescription>
              {isEdit
                ? `ID: ${prompt?.id}. IDs cannot be changed.`
                : "The ID is generated from this text and cannot be changed later."}
            </FieldDescription>
          </Field>

          <Field>
            <FieldLabel htmlFor="prompt-category">Category</FieldLabel>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger id="prompt-category" className="w-full">
                <SelectValue placeholder="Select a category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
                <SelectItem value="__new">New category…</SelectItem>
              </SelectContent>
            </Select>
            {category === "__new" ? (
              <Input
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="Category name"
                maxLength={40}
                className="mt-2"
              />
            ) : null}
          </Field>

          {isEdit ? (
            <Field orientation="horizontal">
              <Switch id="prompt-active" checked={active} onCheckedChange={setActive} />
              <FieldLabel htmlFor="prompt-active" className="font-normal">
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
            {isEdit ? "Save changes" : "Add prompt"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
