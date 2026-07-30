"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MegaphoneIcon, MoreHorizontalIcon, PlusIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { parseAsString, useQueryState } from "nuqs";
import { useState } from "react";
import { toast } from "sonner";

import { audienceSentence } from "@/components/audience-summary";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTable, type Column } from "@/components/data-table";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  cancelCampaign,
  deleteCampaign,
  listCampaigns,
} from "@/lib/api/endpoints/campaigns";
import { errorMessage } from "@/lib/api/errors";
import { keys } from "@/lib/api/keys";
import type { Campaign, CampaignStatus } from "@/lib/api/types";
import { absolute, num, relative, relativeFuture } from "@/lib/format";

const STATUSES: CampaignStatus[] = [
  "draft",
  "scheduled",
  "sending",
  "sent",
  "cancelled",
  "failed",
];

export default function CampaignsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [cancelling, setCancelling] = useState<Campaign | null>(null);
  const [deleting, setDeleting] = useState<Campaign | null>(null);

  const [status, setStatus] = useQueryState("status", parseAsString);

  const campaigns = useQuery({
    queryKey: keys.campaigns.list((status as CampaignStatus) ?? undefined),
    queryFn: () => listCampaigns((status as CampaignStatus) ?? undefined),
    // A send in flight updates its progress bar without a manual refresh.
    refetchInterval: (query) =>
      query.state.data?.some((c) => c.status === "sending") ? 2000 : false,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: keys.campaigns.all });
    void queryClient.invalidateQueries({ queryKey: keys.audit.all });
  };

  const cancel = useMutation({
    mutationFn: (id: string) => cancelCampaign(id),
    onSuccess: (c) => {
      setCancelling(null);
      toast.success("Campaign cancelled", {
        description:
          c.stats.delivered > 0
            ? `${num(c.stats.delivered)} notifications had already been delivered and cannot be recalled.`
            : "Nothing had been sent yet.",
      });
      invalidate();
    },
    onError: (err) => {
      setCancelling(null);
      toast.info(errorMessage(err));
      invalidate();
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteCampaign(id),
    onSuccess: () => {
      setDeleting(null);
      toast.success("Draft deleted");
      invalidate();
    },
    onError: (err) => {
      setDeleting(null);
      toast.info(errorMessage(err));
      invalidate();
    },
  });

  const columns: Column<Campaign>[] = [
    {
      id: "name",
      header: "Campaign",
      sticky: true,
      hideable: false,
      className: "min-w-[200px]",
      cell: (c) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{c.name}</p>
          <Tooltip>
            <TooltipTrigger asChild>
              <p className="text-muted-foreground max-w-[220px] truncate text-xs">
                {c.title}
              </p>
            </TooltipTrigger>
            <TooltipContent className="max-w-72">
              <p className="font-medium">{c.title}</p>
              <p className="text-xs">{c.body}</p>
            </TooltipContent>
          </Tooltip>
        </div>
      ),
    },
    {
      id: "status",
      header: "Status",
      className: "min-w-[140px]",
      cell: (c) =>
        c.status === "sending" ? (
          <div className="space-y-1">
            <StatusBadge status="sending" />
            <Progress
              value={(c.stats.accepted / Math.max(1, c.stats.targeted)) * 100}
              className="h-1.5 w-24"
            />
            <p className="text-muted-foreground tabular text-[11px]">
              {num(c.stats.accepted)} of {num(c.stats.targeted)}
            </p>
          </div>
        ) : (
          <StatusBadge status={c.status} />
        ),
    },
    {
      id: "audience",
      header: "Audience",
      className: "text-muted-foreground max-w-[260px] text-xs",
      cell: (c) => <span className="line-clamp-2">{audienceSentence(c.audience)}</span>,
    },
    {
      id: "targeted",
      header: "Targeted",
      className: "tabular text-right",
      headClassName: "text-right",
      cell: (c) => (c.stats.targeted ? num(c.stats.targeted) : "—"),
    },
    {
      id: "delivered",
      header: "Delivered",
      className: "tabular text-right",
      headClassName: "text-right",
      cell: (c) => (c.stats.delivered ? num(c.stats.delivered) : "—"),
    },
    {
      id: "rate",
      header: "Rate",
      className: "tabular text-right",
      headClassName: "text-right",
      cell: (c) => (c.stats.deliveryRate ? `${c.stats.deliveryRate}%` : "—"),
    },
    {
      id: "when",
      header: "When",
      className: "text-muted-foreground text-xs whitespace-nowrap",
      cell: (c) => {
        if (c.status === "scheduled" && c.scheduledFor) {
          return (
            <Tooltip>
              <TooltipTrigger asChild>
                <span>{relativeFuture(c.scheduledFor)}</span>
              </TooltipTrigger>
              <TooltipContent>{absolute(c.scheduledFor)}</TooltipContent>
            </Tooltip>
          );
        }
        if (c.sentAt) {
          return (
            <Tooltip>
              <TooltipTrigger asChild>
                <span>Sent {relative(c.sentAt)}</span>
              </TooltipTrigger>
              <TooltipContent>{absolute(c.sentAt)}</TooltipContent>
            </Tooltip>
          );
        }
        return `Created ${relative(c.createdAt)}`;
      },
    },
    {
      id: "createdBy",
      header: "Created by",
      className: "text-muted-foreground text-xs whitespace-nowrap",
      cell: (c) => c.createdBy.name,
    },
    {
      id: "actions",
      header: "",
      hideable: false,
      className: "w-10",
      cell: (c) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
            <Button variant="ghost" size="icon" className="size-7">
              <MoreHorizontalIcon className="size-4" />
              <span className="sr-only">Actions</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
            <DropdownMenuItem onClick={() => router.push(`/marketing/push/${c.id}`)}>
              View
            </DropdownMenuItem>
            {c.status === "draft" ? (
              <DropdownMenuItem
                onClick={() => router.push(`/marketing/push/new?from=${c.id}`)}
              >
                Edit
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem
              onClick={() => router.push(`/marketing/push/new?duplicate=${c.id}`)}
            >
              Duplicate
            </DropdownMenuItem>
            {c.status === "scheduled" || c.status === "sending" ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={() => setCancelling(c)}>
                  Cancel
                </DropdownMenuItem>
              </>
            ) : null}
            {c.status === "draft" ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={() => setDeleting(c)}>
                  Delete
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Select
          value={status ?? "all"}
          onValueChange={(v) => void setStatus(v === "all" ? null : v)}
        >
          <SelectTrigger size="sm" className="h-9 w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUSES.map((s) => (
              <SelectItem key={s} value={s} className="capitalize">
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button onClick={() => router.push("/marketing/push/new")}>
          <PlusIcon className="size-4" />
          New campaign
        </Button>
      </div>

      <DataTable
        columns={columns}
        rows={campaigns.data ?? []}
        rowKey={(c) => c.id}
        isLoading={campaigns.isLoading}
        isFetching={campaigns.isFetching && !campaigns.isLoading}
        error={campaigns.error}
        onRetry={() => void campaigns.refetch()}
        onRowClick={(c) => router.push(`/marketing/push/${c.id}`)}
        empty={{
          icon: MegaphoneIcon,
          title: status ? `No ${status} campaigns` : "No campaigns yet",
          description: status
            ? "Try a different status filter."
            : "Create a push campaign to reach users on their devices.",
          action: (
            <Button size="sm" onClick={() => router.push("/marketing/push/new")}>
              New campaign
            </Button>
          ),
        }}
      />

      <ConfirmDialog
        open={cancelling !== null}
        onOpenChange={(v) => !v && setCancelling(null)}
        title={`Cancel ${cancelling?.name}?`}
        confirmLabel="Cancel campaign"
        destructive
        pending={cancel.isPending}
        description={
          cancelling?.status === "sending" ? (
            <>
              <p>Sending will stop immediately.</p>
              <p>
                The {num(cancelling.stats.delivered)} notifications already delivered cannot
                be recalled.
              </p>
            </>
          ) : (
            <p>This scheduled send will not go out. The campaign stays as a record.</p>
          )
        }
        onConfirm={() => cancelling && cancel.mutate(cancelling.id)}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(v) => !v && setDeleting(null)}
        title={`Delete ${deleting?.name}?`}
        confirmLabel="Delete draft"
        destructive
        pending={remove.isPending}
        description={<p>This draft has never been sent. Deleting it cannot be undone.</p>}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </>
  );
}
