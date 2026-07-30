"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangleIcon, ArrowLeftIcon, CopyIcon } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { Cell, Pie, PieChart } from "recharts";
import { toast } from "sonner";

import { audienceSentence } from "@/components/audience-summary";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { PushPreview } from "@/components/push-preview";
import { StatusBadge } from "@/components/status-badge";
import { ErrorState } from "@/components/states";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cancelCampaign, getCampaign } from "@/lib/api/endpoints/campaigns";
import { errorMessage } from "@/lib/api/errors";
import { keys } from "@/lib/api/keys";
import { absolute, num } from "@/lib/format";

/** Plain-language explanation for each Expo error code, so nobody forwards it to an engineer. */
const ERROR_HELP: Record<string, string> = {
  DeviceNotRegistered: "The app was uninstalled or the token expired. Tokens get pruned.",
  MessageRateExceeded: "Sent faster than Expo allows. The worker backs off and retries.",
  MessageTooBig: "The payload exceeded 4KB.",
  InvalidCredentials: "Our push credentials were rejected. Needs an engineer.",
  MismatchSenderId: "The Firebase sender ID does not match the app build.",
};

export default function CampaignDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [cancelling, setCancelling] = useState(false);

  const { data: c, isLoading, error, refetch } = useQuery({
    queryKey: keys.campaigns.detail(id),
    queryFn: () => getCampaign(id),
    refetchInterval: (query) => (query.state.data?.status === "sending" ? 1500 : false),
  });

  const cancel = useMutation({
    mutationFn: () => cancelCampaign(id),
    onSuccess: (updated) => {
      setCancelling(false);
      toast.success("Campaign cancelled", {
        description:
          updated.stats.delivered > 0
            ? `${num(updated.stats.delivered)} already delivered and cannot be recalled.`
            : "Nothing had been sent yet.",
      });
      void queryClient.invalidateQueries({ queryKey: keys.campaigns.all });
    },
    onError: (err) => {
      setCancelling(false);
      toast.info(errorMessage(err));
      void refetch();
    },
  });

  if (error) {
    return <ErrorState error={error} onRetry={() => void refetch()} />;
  }

  if (isLoading || !c) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-20" />
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-64 lg:col-span-2" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  const chartConfig = {
    delivered: { label: "Delivered", color: "var(--chart-4)" },
    failed: { label: "Failed", color: "var(--chart-5)" },
  } satisfies ChartConfig;

  const donut = [
    { key: "delivered", value: c.stats.delivered, fill: "var(--chart-4)" },
    { key: "failed", value: c.stats.failed, fill: "var(--chart-5)" },
  ];

  const timeline: [string, string | null, string | null][] = [
    ["Created", c.createdAt, c.createdBy.name],
    ["Scheduled", c.scheduledFor, null],
    ["Send started", c.sendStartedAt, null],
    ["Send finished", c.sentAt, null],
    ["Cancelled", c.cancelledAt, null],
  ];

  return (
    <>
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => router.back()} className="-ml-2">
          <ArrowLeftIcon className="size-4" />
          Back
        </Button>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold">{c.name}</h2>
            <StatusBadge status={c.status} />
          </div>
          <p className="text-muted-foreground text-xs">
            Created by {c.createdBy.name} · {absolute(c.createdAt)}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => router.push(`/marketing/push/new?duplicate=${c.id}`)}
          >
            <CopyIcon className="size-4" />
            Duplicate
          </Button>
          {c.status === "scheduled" || c.status === "sending" ? (
            <Button variant="destructive" onClick={() => setCancelling(true)}>
              Cancel
            </Button>
          ) : null}
        </div>
      </div>

      {c.error ? (
        <Alert variant="destructive">
          <AlertTriangleIcon />
          <AlertTitle>This campaign failed</AlertTitle>
          <AlertDescription>{c.error}</AlertDescription>
        </Alert>
      ) : null}

      {c.status === "sending" ? (
        <Card>
          <CardContent className="space-y-2 pt-6">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">Sending</span>
              <span className="tabular text-muted-foreground">
                {num(c.stats.accepted)} of {num(c.stats.targeted)}
              </span>
            </div>
            <Progress value={(c.stats.accepted / Math.max(1, c.stats.targeted)) * 100} />
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Message</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <PushPreview title={c.title} body={c.body} />
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="text-muted-foreground text-xs">Title</dt>
                <dd className="font-medium">{c.title}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">Body</dt>
                <dd>{c.body}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">Opens</dt>
                <dd className="font-mono text-xs">{c.deepLink ?? "Nothing"}</dd>
              </div>
              {c.data ? (
                <div>
                  <dt className="text-muted-foreground text-xs">Payload</dt>
                  <dd className="font-mono text-xs">{JSON.stringify(c.data)}</dd>
                </div>
              ) : null}
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Audience</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm">{audienceSentence(c.audience)}</p>
            <div className="border-t pt-3">
              <p className="tabular text-2xl font-semibold">{num(c.stats.targeted)}</p>
              <p className="text-muted-foreground text-xs">devices targeted</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Delivery</CardTitle>
          </CardHeader>
          <CardContent>
            {c.stats.targeted === 0 ? (
              <p className="text-muted-foreground text-sm">
                Nothing sent yet, so there are no delivery numbers.
              </p>
            ) : (
              <>
                <ChartContainer config={chartConfig} className="mx-auto h-40">
                  <PieChart>
                    <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                    <Pie
                      data={donut}
                      dataKey="value"
                      nameKey="key"
                      innerRadius={44}
                      outerRadius={64}
                      strokeWidth={2}
                    >
                      {donut.map((d) => (
                        <Cell key={d.key} fill={d.fill} />
                      ))}
                    </Pie>
                  </PieChart>
                </ChartContainer>

                <dl className="space-y-1.5 text-sm">
                  {[
                    ["Targeted", c.stats.targeted],
                    ["Accepted", c.stats.accepted],
                    ["Delivered", c.stats.delivered],
                    ["Failed", c.stats.failed],
                  ].map(([label, value]) => (
                    <div key={String(label)} className="flex justify-between">
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="tabular font-medium">{num(Number(value))}</dd>
                    </div>
                  ))}
                  <div className="flex justify-between border-t pt-1.5">
                    <dt className="text-muted-foreground">Delivery rate</dt>
                    <dd className="tabular font-semibold">{c.stats.deliveryRate}%</dd>
                  </div>
                </dl>

                {/* Never let a stat imply a measurement we do not have. */}
                <p className="text-muted-foreground mt-3 border-t pt-3 text-xs">
                  Delivery means the device accepted the notification. Opens and taps are not
                  tracked.
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Failures</CardTitle>
          </CardHeader>
          <CardContent>
            {Object.keys(c.stats.errors).length === 0 ? (
              <p className="text-muted-foreground text-sm">No failures recorded.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Code</TableHead>
                    <TableHead className="text-right text-xs">Count</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {Object.entries(c.stats.errors)
                    .filter(([, count]) => count > 0)
                    .map(([code, count]) => (
                      <TableRow key={code}>
                        <TableCell className="py-2">
                          <p className="font-mono text-xs">{code}</p>
                          <p className="text-muted-foreground text-xs">
                            {ERROR_HELP[code] ?? "Unrecognised code."}
                          </p>
                        </TableCell>
                        <TableCell className="tabular text-right align-top">
                          {num(count)}
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Timeline</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="space-y-0">
              {timeline
                .filter(([, at]) => at)
                .map(([label, at, by], i, arr) => (
                  <li key={label} className="flex gap-3 py-1.5">
                    <div className="flex flex-col items-center">
                      <span className="bg-primary mt-1.5 size-2 shrink-0 rounded-full" />
                      {i < arr.length - 1 ? (
                        <span className="bg-border mt-1 w-px flex-1" />
                      ) : null}
                    </div>
                    <div className="pb-1">
                      <p className="text-sm">
                        {label}
                        {by ? <span className="text-muted-foreground"> by {by}</span> : null}
                      </p>
                      <p className="text-muted-foreground text-xs">{absolute(at)}</p>
                    </div>
                  </li>
                ))}
            </ol>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={cancelling}
        onOpenChange={setCancelling}
        title={`Cancel ${c.name}?`}
        confirmLabel="Cancel campaign"
        destructive
        pending={cancel.isPending}
        description={
          c.status === "sending" ? (
            <>
              <p>Sending will stop immediately.</p>
              <p>
                The {num(c.stats.delivered)} notifications already delivered cannot be
                recalled.
              </p>
            </>
          ) : (
            <p>This scheduled send will not go out.</p>
          )
        }
        onConfirm={() => cancel.mutate()}
      />
    </>
  );
}
