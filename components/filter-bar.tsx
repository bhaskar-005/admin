"use client";

import { CheckIcon, SearchIcon, XIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { humanize } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Filters live in the URL (nuqs, in the pages), so a view is shareable and back/forward
 * works. This component only renders the controls and the active-filter chips.
 */

export type FilterChip = { key: string; label: string; onRemove: () => void };

export function FilterBar({
  search,
  children,
  chips,
  onClearAll,
}: {
  search?: {
    value: string;
    onChange: (v: string) => void;
    placeholder?: string;
  };
  children?: ReactNode;
  chips?: FilterChip[];
  onClearAll?: () => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {search ? <DebouncedSearch {...search} /> : null}
        {children}
      </div>

      {chips && chips.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {chips.map((chip) => (
            <Badge
              key={chip.key}
              variant="secondary"
              className="gap-1 py-1 pr-1 pl-2 font-normal"
            >
              {chip.label}
              <button
                type="button"
                onClick={chip.onRemove}
                aria-label={`Remove ${chip.label}`}
                className="hover:bg-background/80 rounded-sm p-0.5"
              >
                <XIcon className="size-3" />
              </button>
            </Badge>
          ))}
          {onClearAll ? (
            <Button variant="ghost" size="sm" onClick={onClearAll} className="h-6 text-xs">
              Clear all
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** 300ms debounce, so typing does not fire a query per keystroke. */
function DebouncedSearch({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const [local, setLocal] = useState(value);
  const [syncedValue, setSyncedValue] = useState(value);

  // Adjust during render rather than in an effect, so an external clear (a chip being
  // removed, or Clear all) lands in the input without an extra paint.
  if (syncedValue !== value) {
    setSyncedValue(value);
    setLocal(value);
  }

  useEffect(() => {
    if (local === value) return;
    const id = setTimeout(() => onChange(local), 300);
    return () => clearTimeout(id);
  }, [local, value, onChange]);

  return (
    <div className="relative w-full sm:w-80">
      <SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
      <Input
        value={local}
        onChange={(e) => setLocal(e.target.value)}
        placeholder={placeholder ?? "Search…"}
        className="h-9 pl-8"
      />
      {local ? (
        <Button
          variant="ghost"
          size="icon"
          onClick={() => {
            setLocal("");
            onChange("");
          }}
          aria-label="Clear search"
          className="absolute top-1/2 right-1 size-7 -translate-y-1/2"
        >
          <XIcon className="size-3.5" />
        </Button>
      ) : null}
    </div>
  );
}

/**
 * A multi-select filter in a popover. shadcn has no multi-select primitive, so this
 * composes popover plus buttons rather than adding a dependency.
 */
export function MultiSelectFilter({
  label,
  options,
  selected,
  onChange,
  formatOption = humanize,
}: {
  label: string;
  options: readonly string[];
  selected: string[];
  onChange: (values: string[]) => void;
  formatOption?: (value: string) => string;
}) {
  const toggle = (value: string) =>
    onChange(
      selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value],
    );

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-9 font-normal">
          {label}
          {selected.length > 0 ? (
            <Badge className="bg-primary text-primary-foreground ml-1 h-4 min-w-4 justify-center px-1 text-[10px]">
              {selected.length}
            </Badge>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-52 p-1">
        {options.map((option) => {
          const active = selected.includes(option);
          return (
            <button
              key={option}
              type="button"
              onClick={() => toggle(option)}
              className={cn(
                "hover:bg-accent flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm transition-colors",
                active && "font-medium",
              )}
            >
              <span
                className={cn(
                  "flex size-4 items-center justify-center rounded border",
                  active && "bg-primary border-primary text-primary-foreground",
                )}
              >
                {active ? <CheckIcon className="size-3" /> : null}
              </span>
              {formatOption(option)}
            </button>
          );
        })}
        {selected.length > 0 ? (
          <Button
            variant="ghost"
            size="sm"
            className="mt-1 h-7 w-full text-xs"
            onClick={() => onChange([])}
          >
            Clear
          </Button>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

/** Tri-state filter: any, yes, no. Used for Verified and Has photos. */
export function TriStateFilter({
  label,
  value,
  onChange,
  yesLabel = "Yes",
  noLabel = "No",
}: {
  label: string;
  value: boolean | null;
  onChange: (value: boolean | null) => void;
  yesLabel?: string;
  noLabel?: string;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-9 font-normal">
          {label}
          {value !== null ? (
            <Badge className="bg-primary text-primary-foreground ml-1 px-1.5 text-[10px]">
              {value ? yesLabel : noLabel}
            </Badge>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-40 p-1">
        {[
          { label: "Any", v: null },
          { label: yesLabel, v: true },
          { label: noLabel, v: false },
        ].map((opt) => (
          <button
            key={String(opt.v)}
            type="button"
            onClick={() => onChange(opt.v)}
            className={cn(
              "hover:bg-accent flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm",
              value === opt.v && "font-medium",
            )}
          >
            <span className="w-4">{value === opt.v ? <CheckIcon className="size-3" /> : null}</span>
            {opt.label}
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}
