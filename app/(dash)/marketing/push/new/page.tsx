"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftIcon, InfoIcon, Loader2, SendIcon, TestTubeIcon } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { PushPreview } from "@/components/push-preview";
import { audienceSentence } from "@/components/audience-summary";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { PUSH_BODY_MAX, PUSH_TITLE_MAX } from "@/lib/api/config";
import {
  createCampaign,
  getCampaign,
  previewAudience,
  scheduleCampaign,
  sendCampaign,
  testCampaign,
} from "@/lib/api/endpoints/campaigns";
import { errorMessage } from "@/lib/api/errors";
import { keys } from "@/lib/api/keys";
import type { Audience, Gender, Membership } from "@/lib/api/types";
import { humanize, num } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Allow-listed so a typo cannot open a blank screen in the app. */
const DEEP_LINKS = [
  { value: "yarify://explore", label: "Explore" },
  { value: "yarify://likes", label: "Likes" },
  { value: "yarify://messages", label: "Messages" },
  { value: "yarify://profile", label: "Profile" },
  { value: "yarify://gold", label: "Yarify Gold" },
];

/**
 * The 5 minute floor the API enforces. Module scope, not a component body: reading the
 * clock is impure, so it must not sit anywhere the render pass could reach it.
 */
function isTooSoon(value: string): boolean {
  if (!value) return false;
  return new Date(value).getTime() < Date.now() + 5 * 60_000;
}

const CITIES = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Pune", "Chennai"];
const GENDERS: Gender[] = ["woman", "man", "nonbinary", "other"];
const MEMBERSHIPS: Membership[] = ["free", "gold"];
const LANGUAGES = ["en", "hi", "ta", "te", "kn", "ml"];
const PLATFORMS = ["android", "ios", "web"] as const;

export default function ComposerPage() {
  const router = useRouter();
  const params = useSearchParams();
  const queryClient = useQueryClient();

  const sourceId = params.get("from") ?? params.get("duplicate");
  const isDuplicate = params.has("duplicate");

  const source = useQuery({
    queryKey: keys.campaigns.detail(sourceId ?? ""),
    queryFn: () => getCampaign(sourceId!),
    enabled: Boolean(sourceId),
  });

  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [deepLink, setDeepLink] = useState<string>("yarify://explore");
  const [campaignTag, setCampaignTag] = useState("");

  const [membership, setMembership] = useState<Membership[]>([]);
  const [gender, setGender] = useState<Gender[]>([]);
  const [ageRange, setAgeRange] = useState<[number, number]>([18, 99]);
  const [verified, setVerified] = useState<"any" | "true" | "false">("any");
  const [onboarded, setOnboarded] = useState(true);
  const [activityMode, setActivityMode] = useState<"any" | "active" | "inactive">("any");
  const [activityDays, setActivityDays] = useState(30);
  const [languages, setLanguages] = useState<string[]>([]);
  const [platforms, setPlatforms] = useState<string[]>([]);
  const [city, setCity] = useState<string>("any");
  const [radiusKm, setRadiusKm] = useState(50);
  const [userIds, setUserIds] = useState("");

  const [delivery, setDelivery] = useState<"now" | "schedule">("now");
  const [scheduledAt, setScheduledAt] = useState("");
  const [sendOpen, setSendOpen] = useState(false);

  const pickScheduledAt = (value: string) => {
    setScheduledAt(value);
    setScheduleTooSoon(isTooSoon(value));
  };

  /**
   * Prefill from an existing campaign when editing a draft or duplicating. Applied during
   * render on the id changing, so the form is never briefly blank after the fetch lands.
   */
  const [prefilledId, setPrefilledId] = useState<string | null>(null);
  if (source.data && source.data.id !== prefilledId) {
    const c = source.data;
    setPrefilledId(c.id);
    setName(isDuplicate ? `${c.name} (copy)` : c.name);
    setTitle(c.title);
    setBody(c.body);
    setDeepLink(c.deepLink ?? "yarify://explore");
    setMembership(c.audience.membership ?? []);
    setGender(c.audience.gender ?? []);
    setAgeRange([c.audience.ageMin ?? 18, c.audience.ageMax ?? 99]);
    setVerified(
      c.audience.verified === undefined ? "any" : c.audience.verified ? "true" : "false",
    );
    setOnboarded(c.audience.onboardingState?.includes("completed") ?? true);
    if (c.audience.lastActiveWithinDays != null) {
      setActivityMode("active");
      setActivityDays(c.audience.lastActiveWithinDays);
    } else if (c.audience.inactiveForDays != null) {
      setActivityMode("inactive");
      setActivityDays(c.audience.inactiveForDays);
    }
    setLanguages(c.audience.language ?? []);
    setPlatforms(c.audience.platform ?? []);
    setCity(c.audience.city ?? "any");
    setRadiusKm(c.audience.radiusKm ?? 50);
  }

  const audience = useMemo<Audience>(
    () => ({
      // Always forced to active. Suspended users never receive marketing.
      status: ["active"],
      membership: membership.length ? membership : undefined,
      gender: gender.length ? gender : undefined,
      ageMin: ageRange[0],
      ageMax: ageRange[1],
      verified: verified === "any" ? undefined : verified === "true",
      onboardingState: onboarded ? ["completed"] : undefined,
      lastActiveWithinDays: activityMode === "active" ? activityDays : null,
      inactiveForDays: activityMode === "inactive" ? activityDays : null,
      language: languages.length ? languages : undefined,
      platform: platforms.length ? (platforms as Audience["platform"]) : undefined,
      city: city === "any" ? null : city,
      radiusKm: city === "any" ? null : radiusKm,
      userIds: userIds.trim()
        ? userIds
            .split(/[\s,]+/)
            .map((s) => s.trim())
            .filter(Boolean)
        : null,
    }),
    [
      membership,
      gender,
      ageRange,
      verified,
      onboarded,
      activityMode,
      activityDays,
      languages,
      platforms,
      city,
      radiusKm,
      userIds,
    ],
  );

  // Debounced, so dragging the age slider does not fire a request per pixel.
  const [debouncedAudience, setDebouncedAudience] = useState(audience);
  useEffect(() => {
    const id = setTimeout(() => setDebouncedAudience(audience), 500);
    return () => clearTimeout(id);
  }, [audience]);

  const reach = useQuery({
    queryKey: keys.campaigns.audience(debouncedAudience),
    queryFn: () => previewAudience(debouncedAudience),
  });

  const titleOver = title.length > PUSH_TITLE_MAX;
  const bodyOver = body.length > PUSH_BODY_MAX;

  // The 5 minute floor the API enforces, validated in the change handler. Reading the clock
  // during render is impure, so the verdict is captured when the time is picked.
  const [scheduleTooSoon, setScheduleTooSoon] = useState(false);

  const incomplete =
    !name.trim() || !title.trim() || !body.trim() || titleOver || bodyOver;

  const save = useMutation({
    mutationFn: async (mode: "draft" | "schedule" | "send") => {
      const created = await createCampaign({
        name: name.trim(),
        title: title.trim(),
        body: body.trim(),
        deepLink,
        data: campaignTag ? { campaign: campaignTag } : null,
        audience,
        scheduledFor: null,
      });
      if (mode === "schedule") {
        return scheduleCampaign(created.id, new Date(scheduledAt).toISOString());
      }
      if (mode === "send") return sendCampaign(created.id);
      return created;
    },
    onSuccess: (c, mode) => {
      void queryClient.invalidateQueries({ queryKey: keys.campaigns.all });
      void queryClient.invalidateQueries({ queryKey: keys.audit.all });
      setSendOpen(false);
      toast.success(
        mode === "draft"
          ? "Draft saved"
          : mode === "schedule"
            ? "Campaign scheduled"
            : "Campaign sending",
        {
          description:
            mode === "send"
              ? `Going out to ${num(c.stats.targeted)} devices.`
              : mode === "schedule"
                ? "The audience is recalculated at send time."
                : undefined,
        },
      );
      router.push(`/marketing/push/${c.id}`);
    },
    onError: (err) => {
      setSendOpen(false);
      toast.error(errorMessage(err));
    },
  });

  return (
    <>
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => router.back()} className="-ml-2">
          <ArrowLeftIcon className="size-4" />
          Back
        </Button>
        <h2 className="text-base font-semibold">
          {isDuplicate ? "Duplicate campaign" : sourceId ? "Edit draft" : "New campaign"}
        </h2>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          {/* 1. Basics */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Basics</CardTitle>
            </CardHeader>
            <CardContent>
              <Field>
                <FieldLabel htmlFor="name">Internal name</FieldLabel>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Weekend re-engagement"
                />
                <FieldDescription>
                  Not shown to users. Only for finding this campaign later.
                </FieldDescription>
              </Field>
            </CardContent>
          </Card>

          {/* 2. Message */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Message</CardTitle>
              <CardDescription>
                Android and iOS truncate longer text in the notification tray.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <Field>
                  <div className="flex items-center justify-between">
                    <FieldLabel htmlFor="title">Title</FieldLabel>
                    <span
                      className={cn(
                        "tabular text-xs",
                        title.length > PUSH_TITLE_MAX - 8
                          ? "text-warn-fg font-medium"
                          : "text-muted-foreground",
                        titleOver && "text-danger-fg",
                      )}
                    >
                      {title.length}/{PUSH_TITLE_MAX}
                    </span>
                  </div>
                  <Input
                    id="title"
                    value={title}
                    maxLength={PUSH_TITLE_MAX}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Someone new is waiting 👀"
                    aria-invalid={titleOver}
                  />
                </Field>

                <Field>
                  <div className="flex items-center justify-between">
                    <FieldLabel htmlFor="body">Body</FieldLabel>
                    <span
                      className={cn(
                        "tabular text-xs",
                        body.length > PUSH_BODY_MAX - 20
                          ? "text-warn-fg font-medium"
                          : "text-muted-foreground",
                        bodyOver && "text-danger-fg",
                      )}
                    >
                      {body.length}/{PUSH_BODY_MAX}
                    </span>
                  </div>
                  <Textarea
                    id="body"
                    value={body}
                    maxLength={PUSH_BODY_MAX}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="3 new people matched your vibe this week."
                    className="min-h-20 resize-none"
                    aria-invalid={bodyOver}
                  />
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="deeplink">Opens</FieldLabel>
                    <Select value={deepLink} onValueChange={setDeepLink}>
                      <SelectTrigger id="deeplink" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DEEP_LINKS.map((d) => (
                          <SelectItem key={d.value} value={d.value}>
                            {d.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FieldDescription>Allow-listed app routes only.</FieldDescription>
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="tag">Campaign tag</FieldLabel>
                    <Input
                      id="tag"
                      value={campaignTag}
                      onChange={(e) => setCampaignTag(e.target.value)}
                      placeholder="weekend-reengage"
                    />
                    <FieldDescription>Optional, added to the payload.</FieldDescription>
                  </Field>
                </div>
              </FieldGroup>
            </CardContent>
          </Card>

          {/* 3. Audience */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Audience</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-center gap-2">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Badge variant="outline" className="text-muted-foreground gap-1">
                      <InfoIcon className="size-3" />
                      Active users only
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-64">
                    Fixed. Suspended, paused and deleted accounts never receive marketing,
                    and neither do users who turned off offer notifications.
                  </TooltipContent>
                </Tooltip>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <CheckboxGroup
                  label="Plan"
                  options={MEMBERSHIPS}
                  selected={membership}
                  onChange={(v) => setMembership(v as Membership[])}
                />
                <CheckboxGroup
                  label="Gender"
                  options={GENDERS}
                  selected={gender}
                  onChange={(v) => setGender(v as Gender[])}
                />
              </div>

              <Field>
                <FieldLabel>
                  Age range
                  <span className="text-muted-foreground tabular ml-2 font-normal">
                    {ageRange[0]} to {ageRange[1]}
                  </span>
                </FieldLabel>
                <Slider
                  min={18}
                  max={99}
                  step={1}
                  value={ageRange}
                  onValueChange={(v) => setAgeRange([v[0]!, v[1]!])}
                  className="mt-2"
                />
              </Field>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="verified">Verification</FieldLabel>
                  <Select
                    value={verified}
                    onValueChange={(v) => setVerified(v as typeof verified)}
                  >
                    <SelectTrigger id="verified" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="any">Any</SelectItem>
                      <SelectItem value="true">Verified only</SelectItem>
                      <SelectItem value="false">Not verified</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>

                <Field orientation="horizontal" className="items-end pb-2">
                  <Checkbox
                    id="onboarded"
                    checked={onboarded}
                    onCheckedChange={(v) => setOnboarded(v === true)}
                  />
                  <FieldLabel htmlFor="onboarded" className="font-normal">
                    Completed onboarding only
                  </FieldLabel>
                </Field>
              </div>

              <Field>
                <FieldLabel>Activity</FieldLabel>
                <RadioGroup
                  value={activityMode}
                  onValueChange={(v) => setActivityMode(v as typeof activityMode)}
                  className="gap-2"
                >
                  {[
                    ["any", "Any activity"],
                    ["active", "Active within"],
                    ["inactive", "Inactive for"],
                  ].map(([value, label]) => (
                    <div key={value} className="flex items-center gap-2">
                      <RadioGroupItem value={value} id={`activity-${value}`} />
                      <Label htmlFor={`activity-${value}`} className="font-normal">
                        {label}
                      </Label>
                      {activityMode === value && value !== "any" ? (
                        <Select
                          value={String(activityDays)}
                          onValueChange={(v) => setActivityDays(Number(v))}
                        >
                          <SelectTrigger size="sm" className="ml-1 w-[110px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {[7, 14, 30, 60, 90].map((d) => (
                              <SelectItem key={d} value={String(d)}>
                                {d} days
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : null}
                    </div>
                  ))}
                </RadioGroup>
                <FieldDescription>
                  Active within and inactive for are mutually exclusive.
                </FieldDescription>
              </Field>

              <div className="grid gap-5 sm:grid-cols-2">
                <CheckboxGroup
                  label="Language"
                  options={LANGUAGES}
                  selected={languages}
                  onChange={setLanguages}
                  formatOption={(l) => l.toUpperCase()}
                />
                <CheckboxGroup
                  label="Platform"
                  options={PLATFORMS}
                  selected={platforms}
                  onChange={setPlatforms}
                />
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="city">City</FieldLabel>
                  <Select value={city} onValueChange={setCity}>
                    <SelectTrigger id="city" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="any">Anywhere</SelectItem>
                      {CITIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                {city !== "any" ? (
                  <Field>
                    <FieldLabel>
                      Radius
                      <span className="text-muted-foreground tabular ml-2 font-normal">
                        {radiusKm} km
                      </span>
                    </FieldLabel>
                    <Slider
                      min={5}
                      max={200}
                      step={5}
                      value={[radiusKm]}
                      onValueChange={(v) => setRadiusKm(v[0]!)}
                      className="mt-2"
                    />
                  </Field>
                ) : null}
              </div>

              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" size="sm" className="text-muted-foreground -ml-2">
                    Specific user IDs
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent className="pt-2">
                  <Textarea
                    value={userIds}
                    onChange={(e) => setUserIds(e.target.value)}
                    placeholder="One ID per line, or comma separated"
                    className="min-h-20 font-mono text-xs"
                  />
                  <p className="text-muted-foreground mt-1 text-xs">
                    For one-off sends. Capped at 10,000 IDs.
                  </p>
                </CollapsibleContent>
              </Collapsible>

              {/* Reach, with the exclusions visible. This stops "why is reach lower than
                  my segment" becoming a support ticket. */}
              <div className="bg-muted/50 space-y-1.5 rounded-lg border p-3">
                {reach.isLoading ? (
                  <>
                    <Skeleton className="h-5 w-48" />
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-4 w-56" />
                  </>
                ) : reach.data ? (
                  <>
                    <p className="tabular text-sm font-semibold">
                      {num(reach.data.estimatedUsers)} users ·{" "}
                      {num(reach.data.estimatedDevices)} devices
                    </p>
                    <p className="text-muted-foreground tabular text-xs">
                      Android {num(reach.data.breakdown.android)} · iOS{" "}
                      {num(reach.data.breakdown.ios)} · Web {num(reach.data.breakdown.web)}
                    </p>
                    <p className="text-muted-foreground tabular text-xs">
                      Excluded: {num(reach.data.excluded.optedOut)} opted out of offers ·{" "}
                      {num(reach.data.excluded.noToken)} no push token ·{" "}
                      {num(reach.data.excluded.suspended)} suspended
                    </p>
                    {reach.data.estimatedDevices === 0 ? (
                      <p className="text-danger-fg text-xs font-medium">
                        This audience matches no devices. Widen the filters.
                      </p>
                    ) : null}
                  </>
                ) : null}
              </div>
            </CardContent>
          </Card>

          {/* 4. Delivery */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Delivery</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <RadioGroup
                value={delivery}
                onValueChange={(v) => setDelivery(v as "now" | "schedule")}
                className="gap-2"
              >
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="now" id="delivery-now" />
                  <Label htmlFor="delivery-now" className="font-normal">
                    Send now
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="schedule" id="delivery-schedule" />
                  <Label htmlFor="delivery-schedule" className="font-normal">
                    Schedule for later
                  </Label>
                </div>
              </RadioGroup>

              {delivery === "schedule" ? (
                <Field>
                  <FieldLabel htmlFor="when">Date and time</FieldLabel>
                  <Input
                    id="when"
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => pickScheduledAt(e.target.value)}
                    aria-invalid={scheduleTooSoon}
                    className="w-full sm:w-64"
                  />
                  <FieldDescription
                    className={scheduleTooSoon ? "text-danger-fg" : undefined}
                  >
                    {scheduleTooSoon
                      ? "Pick a time at least 5 minutes from now."
                      : scheduledAt
                        ? `Your local time. UTC: ${new Date(scheduledAt).toISOString().slice(0, 16).replace("T", " ")}`
                        : "Your local timezone."}
                  </FieldDescription>
                  <p className="text-muted-foreground mt-1 text-xs">
                    Scheduled sends are queued on our servers. The audience is recalculated
                    at send time, so newly matching users are included.
                  </p>
                </Field>
              ) : null}
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              onClick={() => save.mutate("draft")}
              disabled={incomplete || save.isPending}
            >
              Save draft
            </Button>

            {delivery === "schedule" ? (
              <Button
                onClick={() => save.mutate("schedule")}
                disabled={incomplete || !scheduledAt || scheduleTooSoon || save.isPending}
              >
                {save.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
                Schedule campaign
              </Button>
            ) : (
              <Button
                onClick={() => setSendOpen(true)}
                disabled={incomplete || save.isPending || reach.data?.estimatedDevices === 0}
              >
                <SendIcon className="size-4" />
                Send now
              </Button>
            )}
          </div>
        </div>

        {/* Sticky preview */}
        <div className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Preview</CardTitle>
            </CardHeader>
            <CardContent>
              <PushPreview title={title} body={body} />
            </CardContent>
          </Card>

          <TestSendCard title={title} body={body} audience={audience} />
        </div>
      </div>

      {/* The heaviest dialog in the app: typed count required. */}
      <ConfirmDialog
        open={sendOpen}
        onOpenChange={setSendOpen}
        title={`Send to ${num(reach.data?.estimatedDevices ?? 0)} devices?`}
        confirmLabel="Send now"
        destructive
        pending={save.isPending}
        typeToConfirm={String(reach.data?.estimatedDevices ?? 0)}
        typeToConfirmLabel="Type the device count to confirm"
        description={
          <>
            <p className="font-medium">{audienceSentence(audience)}</p>
            <p>
              This cannot be undone. Notifications already delivered cannot be recalled.
            </p>
          </>
        }
        extra={
          <div className="bg-muted/50 rounded-md border p-3">
            <p className="text-sm font-semibold">{title}</p>
            <p className="text-muted-foreground text-xs">{body}</p>
          </div>
        }
        onConfirm={() => save.mutate("send")}
      />
    </>
  );
}

function CheckboxGroup({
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
  return (
    <Field>
      <FieldLabel>
        {label}
        {selected.length === 0 ? (
          <span className="text-muted-foreground ml-1 font-normal">(any)</span>
        ) : null}
      </FieldLabel>
      <div className="flex flex-wrap gap-3">
        {options.map((option) => (
          <div key={option} className="flex items-center gap-1.5">
            <Checkbox
              id={`${label}-${option}`}
              checked={selected.includes(option)}
              onCheckedChange={(v) =>
                onChange(
                  v === true ? [...selected, option] : selected.filter((s) => s !== option),
                )
              }
            />
            <Label htmlFor={`${label}-${option}`} className="text-sm font-normal">
              {formatOption(option)}
            </Label>
          </div>
        ))}
      </div>
    </Field>
  );
}

/**
 * Admin accounts are not app accounts, so a test needs an explicit device target. Says so,
 * rather than letting someone wonder why "send to me" is missing.
 */
function TestSendCard({
  title,
  body,
  audience,
}: {
  title: string;
  body: string;
  audience: Audience;
}) {
  const [target, setTarget] = useState("");

  const test = useMutation({
    mutationFn: async () => {
      // A draft is created first so the test has something to reference, matching the API
      // where /campaigns/:id/test needs an id.
      const created = await createCampaign({
        name: "Test send",
        title: title || "Test",
        body: body || "Test",
        deepLink: null,
        audience,
      });
      const isToken = target.startsWith("ExponentPushToken");
      return testCampaign(created.id, isToken ? { expoPushToken: target } : { userId: target });
    },
    onSuccess: () => toast.success("Test notification sent"),
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Send a test</CardTitle>
        <CardDescription>
          Admin accounts are not app accounts, so pick a real device.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className="w-full">
              <TestTubeIcon className="size-4" />
              Send test
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-72 space-y-3">
            <Field>
              <FieldLabel htmlFor="test-target">User ID or Expo push token</FieldLabel>
              <Input
                id="test-target"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                placeholder="018f… or ExponentPushToken[…]"
                className="font-mono text-xs"
              />
            </Field>
            <Button
              size="sm"
              className="w-full"
              disabled={!target.trim() || test.isPending}
              onClick={() => test.mutate()}
            >
              {test.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              Send
            </Button>
            <p className="text-muted-foreground text-xs">
              Limited to 10 test sends per hour.
            </p>
          </PopoverContent>
        </Popover>
      </CardContent>
    </Card>
  );
}
