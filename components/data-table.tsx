"use client";

import type { LucideIcon } from "lucide-react";
import { ChevronLeft, ChevronRight, Columns3, Inbox } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/states";
import { num } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * The shared table. Cursor pagination, column visibility, sticky header, and all four
 * states from UI doc §6. Every list screen uses this; none of them re-implement it.
 *
 * There is no page-number control on purpose: the API is keyset paginated, so Previous
 * and Next plus filters is how you reach a row (UI doc §0.5).
 */

export type Column<T> = {
  id: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** Header and cell classes, for width and alignment. */
  className?: string;
  headClassName?: string;
  /** Excluded from the column-visibility menu when false. */
  hideable?: boolean;
  /** Sticky first column. */
  sticky?: boolean;
};

export type DataTableProps<T> = {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  isLoading: boolean;
  isFetching?: boolean;
  error?: unknown;
  onRetry?: () => void;
  onRowClick?: (row: T) => void;

  /** Pagination, from useCursorList. */
  page?: {
    canPrev: boolean;
    canNext: boolean;
    prev: () => void;
    next: () => void;
    rangeStart: number;
    rangeEnd: number;
    total?: number;
    limit: number;
    onLimitChange?: (limit: number) => void;
  };

  /** Empty state, distinguishing "nothing yet" from "nothing matches". */
  empty?: {
    icon?: LucideIcon;
    title: string;
    description?: string;
    action?: ReactNode;
  };

  hiddenColumns?: string[];
  onHiddenColumnsChange?: (ids: string[]) => void;
};

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  isLoading,
  isFetching = false,
  error,
  onRetry,
  onRowClick,
  page,
  empty,
  hiddenColumns = [],
  onHiddenColumnsChange,
}: DataTableProps<T>) {
  const visible = columns.filter((c) => !hiddenColumns.includes(c.id));

  if (error && !isLoading) {
    return <ErrorState error={error} onRetry={onRetry} />;
  }

  return (
    <div className="space-y-3">
      {onHiddenColumnsChange ? (
        <div className="flex justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <Columns3 className="size-3.5" />
                Columns
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel>Show columns</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {columns
                .filter((c) => c.hideable !== false)
                .map((c) => (
                  <DropdownMenuCheckboxItem
                    key={c.id}
                    checked={!hiddenColumns.includes(c.id)}
                    onCheckedChange={(checked) =>
                      onHiddenColumnsChange(
                        checked
                          ? hiddenColumns.filter((id) => id !== c.id)
                          : [...hiddenColumns, c.id],
                      )
                    }
                  >
                    {typeof c.header === "string" ? c.header : c.id}
                  </DropdownMenuCheckboxItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ) : null}

      {/* Horizontal scroll lives inside this container only, so the page body never
          scrolls sideways. */}
      <div className="bg-card overflow-hidden rounded-lg border">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/60 sticky top-0 z-10">
              <TableRow className="hover:bg-transparent">
                {visible.map((c) => (
                  <TableHead
                    key={c.id}
                    scope="col"
                    className={cn(
                      "h-10 text-xs font-semibold whitespace-nowrap",
                      c.sticky && "bg-muted/60 sticky left-0 z-20",
                      c.headClassName ?? c.className,
                    )}
                  >
                    {c.header}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>

            {isLoading ? (
              <TableSkeleton columns={visible.length} />
            ) : rows.length === 0 ? (
              <TableBody>
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={visible.length} className="p-0">
                    <EmptyState
                      icon={empty?.icon ?? Inbox}
                      title={empty?.title ?? "Nothing here yet"}
                      description={empty?.description}
                      action={empty?.action}
                    />
                  </TableCell>
                </TableRow>
              </TableBody>
            ) : (
              <TableBody
                className={cn(
                  "transition-opacity",
                  isFetching && "pointer-events-none opacity-60",
                )}
              >
                {rows.map((row) => (
                  <TableRow
                    key={rowKey(row)}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={cn("h-11", onRowClick && "cursor-pointer")}
                  >
                    {visible.map((c) => (
                      <TableCell
                        key={c.id}
                        className={cn(
                          "py-2",
                          c.sticky && "bg-card sticky left-0",
                          c.className,
                        )}
                      >
                        {c.cell(row)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            )}
          </Table>
        </div>
      </div>

      {page ? (
        <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="tabular">
            {isLoading ? (
              "Loading…"
            ) : rows.length === 0 ? (
              "No results"
            ) : (
              <>
                Showing {num(page.rangeStart)} to {num(page.rangeEnd)}
                {page.total !== undefined ? <> of {num(page.total)}</> : null}
              </>
            )}
          </div>
          <div className="flex items-center gap-3">
            {page.onLimitChange ? (
              <div className="flex items-center gap-2">
                <span className="text-xs">Rows</span>
                <Select
                  value={String(page.limit)}
                  onValueChange={(v) => page.onLimitChange?.(Number(v))}
                >
                  <SelectTrigger size="sm" className="w-[72px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="20">20</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={page.prev}
                disabled={!page.canPrev || isFetching}
              >
                <ChevronLeft className="size-3.5" />
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={page.next}
                disabled={!page.canNext || isFetching}
              >
                Next
                <ChevronRight className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
