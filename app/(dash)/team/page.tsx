"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckIcon,
  CopyIcon,
  LockIcon,
  MoreHorizontalIcon,
  ShieldAlertIcon,
  TriangleAlertIcon,
  UserPlusIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTable, type Column } from "@/components/data-table";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/states";
import { StatusBadge } from "@/components/status-badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
  DropdownMenuSeparator,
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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { errorCode, errorMessage } from "@/lib/api/errors";
import {
  createTeamMember,
  deleteTeamMember,
  listTeam,
  resetTeamPassword,
  updateTeamMember,
} from "@/lib/api/endpoints/team";
import { keys } from "@/lib/api/keys";
import type { AdminRole, TeamMember } from "@/lib/api/types";
import { usePermission } from "@/lib/auth/admin-auth";
import { absolute, initials, relative } from "@/lib/format";

export default function TeamPage() {
  const canManage = usePermission("team.manage");
  const queryClient = useQueryClient();

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<TeamMember | null>(null);
  const [removing, setRemoving] = useState<TeamMember | null>(null);
  const [disabling, setDisabling] = useState<TeamMember | null>(null);
  const [revealed, setRevealed] = useState<{ name: string; password: string } | null>(null);

  const team = useQuery({
    queryKey: keys.team.list,
    queryFn: listTeam,
    enabled: canManage,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: keys.team.all });
    void queryClient.invalidateQueries({ queryKey: keys.audit.all });
  };

  const update = useMutation({
    mutationFn: (vars: {
      id: string;
      patch: { name?: string; role?: AdminRole; status?: "active" | "disabled" };
    }) => updateTeamMember(vars.id, vars.patch),
    onSuccess: (m) => {
      setEditing(null);
      setDisabling(null);
      toast.success(`${m.name} updated`);
      invalidate();
    },
    onError: (err) => {
      setEditing(null);
      setDisabling(null);
      // The server is the control. If a guard fires here, surface it and refetch.
      toast.error(errorMessage(err));
      invalidate();
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteTeamMember(id),
    onSuccess: () => {
      setRemoving(null);
      toast.success("Team member removed", {
        description: "Their audit history is preserved.",
      });
      invalidate();
    },
    onError: (err) => {
      setRemoving(null);
      toast.error(errorMessage(err));
      invalidate();
    },
  });

  const resetPassword = useMutation({
    mutationFn: (m: TeamMember) => resetTeamPassword(m.id),
    onSuccess: (res, m) => {
      setRevealed({ name: m.name, password: res.temporaryPassword });
      invalidate();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  // The nav item is hidden for admins; the page explains itself if reached by link.
  if (!canManage) {
    return (
      <>
        <PageHeader title="Team" />
        <EmptyState
          icon={ShieldAlertIcon}
          title="You do not have access to this page"
          description="Only superadmins can manage team members. Ask a superadmin if you need access."
        />
      </>
    );
  }

  const activeSuperadmins =
    team.data?.filter((m) => m.role === "superadmin" && m.status === "active") ?? [];
  const isLastSuperadmin = (m: TeamMember) =>
    m.role === "superadmin" && m.status === "active" && activeSuperadmins.length <= 1;

  const columns: Column<TeamMember>[] = [
    {
      id: "name",
      header: "Name",
      sticky: true,
      hideable: false,
      className: "min-w-[180px]",
      cell: (m) => (
        <div className="flex items-center gap-2.5">
          <Avatar className="size-8">
            <AvatarFallback className="text-xs">{initials(m.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate font-medium">
              {m.name}
              {m.isSelf ? (
                <span className="text-muted-foreground font-normal"> (you)</span>
              ) : null}
            </p>
            {m.mustChangePassword ? (
              <p className="text-warn-fg text-xs">Has not signed in yet</p>
            ) : null}
          </div>
        </div>
      ),
    },
    {
      id: "email",
      header: "Email",
      className: "text-muted-foreground font-mono text-xs",
      cell: (m) => m.email,
    },
    { id: "role", header: "Role", cell: (m) => <StatusBadge status={m.role} /> },
    {
      id: "password",
      header: "Password",
      cell: () => (
        // Decoration. Passwords are argon2id hashes; nothing can display one.
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="text-muted-foreground flex items-center gap-1.5">
              <LockIcon className="size-3" />
              <span className="tracking-widest">••••••••</span>
            </span>
          </TooltipTrigger>
          <TooltipContent className="max-w-60">
            Passwords are hashed and cannot be viewed. Use Reset password to issue a new one.
          </TooltipContent>
        </Tooltip>
      ),
    },
    { id: "status", header: "Status", cell: (m) => <StatusBadge status={m.status} /> },
    {
      id: "lastLogin",
      header: "Last login",
      className: "text-muted-foreground text-xs whitespace-nowrap",
      cell: (m) =>
        m.lastLoginAt ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span>{relative(m.lastLoginAt)}</span>
            </TooltipTrigger>
            <TooltipContent>{absolute(m.lastLoginAt)}</TooltipContent>
          </Tooltip>
        ) : (
          "Never"
        ),
    },
    {
      id: "createdBy",
      header: "Added by",
      className: "text-muted-foreground text-xs",
      cell: (m) => m.createdBy?.name ?? "—",
    },
    {
      id: "actions",
      header: "",
      hideable: false,
      className: "w-10",
      cell: (m) => {
        const last = isLastSuperadmin(m);
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-7">
                <MoreHorizontalIcon className="size-4" />
                <span className="sr-only">Actions for {m.name}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setEditing(m)}>Edit</DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => resetPassword.mutate(m)}
                disabled={resetPassword.isPending}
              >
                Reset password
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <GuardedItem
                disabled={m.isSelf || last}
                reason={
                  m.isSelf
                    ? "You cannot disable your own account"
                    : "The last superadmin cannot be disabled"
                }
                label={m.status === "active" ? "Disable" : "Enable"}
                destructive={m.status === "active"}
                onClick={() =>
                  m.status === "active"
                    ? setDisabling(m)
                    : update.mutate({ id: m.id, patch: { status: "active" } })
                }
              />
              <GuardedItem
                disabled={m.isSelf || last}
                reason={
                  m.isSelf
                    ? "You cannot remove your own account"
                    : "The last superadmin cannot be removed"
                }
                label="Remove"
                destructive
                onClick={() => setRemoving(m)}
              />
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  return (
    <>
      <PageHeader
        title="Team"
        description="Who can access this panel. Superadmins can add and remove members."
        actions={
          <Button onClick={() => setCreating(true)}>
            <UserPlusIcon className="size-4" />
            Add member
          </Button>
        }
      />

      <DataTable
        columns={columns}
        rows={team.data ?? []}
        rowKey={(m) => m.id}
        isLoading={team.isLoading}
        isFetching={team.isFetching && !team.isLoading}
        error={team.error}
        onRetry={() => void team.refetch()}
        empty={{ title: "No team members", description: "Add the first one." }}
      />

      <AddMemberDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={(name, password) => {
          setCreating(false);
          setRevealed({ name, password });
          invalidate();
        }}
      />

      <EditMemberDialog
        member={editing}
        onOpenChange={(v) => !v && setEditing(null)}
        pending={update.isPending}
        disableRoleChange={editing ? editing.isSelf || isLastSuperadmin(editing) : false}
        onSave={(patch) => editing && update.mutate({ id: editing.id, patch })}
      />

      {/* Shown once, and the dialog cannot be dismissed accidentally. */}
      <PasswordRevealDialog
        data={revealed}
        onClose={() => setRevealed(null)}
      />

      <ConfirmDialog
        open={disabling !== null}
        onOpenChange={(v) => !v && setDisabling(null)}
        title={`Disable ${disabling?.name}?`}
        confirmLabel="Disable account"
        destructive
        pending={update.isPending}
        description={
          <>
            <p>They will be signed out immediately and cannot sign in again.</p>
            <p>Their audit history is preserved, and you can re-enable them later.</p>
          </>
        }
        onConfirm={() =>
          disabling && update.mutate({ id: disabling.id, patch: { status: "disabled" } })
        }
      />

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(v) => !v && setRemoving(null)}
        title={`Remove ${removing?.name}?`}
        confirmLabel="Remove member"
        destructive
        pending={remove.isPending}
        description={
          <>
            <p>They lose access immediately and their sessions are revoked.</p>
            <p>
              Their audit history is preserved, so past actions stay attributable. This cannot
              be undone.
            </p>
          </>
        }
        onConfirm={() => removing && remove.mutate(removing.id)}
      />
    </>
  );
}

/** A disabled menu item still needs to say why, so the guard is not a mystery. */
function GuardedItem({
  disabled,
  reason,
  label,
  destructive,
  onClick,
}: {
  disabled: boolean;
  reason: string;
  label: string;
  destructive?: boolean;
  onClick: () => void;
}) {
  if (disabled) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <div>
            <DropdownMenuItem disabled className="text-muted-foreground">
              {label}
            </DropdownMenuItem>
          </div>
        </TooltipTrigger>
        <TooltipContent className="max-w-56">{reason}</TooltipContent>
      </Tooltip>
    );
  }
  return (
    <DropdownMenuItem variant={destructive ? "destructive" : "default"} onClick={onClick}>
      {label}
    </DropdownMenuItem>
  );
}

function AddMemberDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (name: string, password: string) => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AdminRole>("admin");
  const [emailError, setEmailError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: () => createTeamMember({ name: name.trim(), email: email.trim(), role }),
    onSuccess: (res) => {
      onCreated(res.admin.name, res.temporaryPassword);
      setName("");
      setEmail("");
      setRole("admin");
      setEmailError(null);
    },
    onError: (err) => {
      if (errorCode(err) === "ADMIN_EMAIL_TAKEN") setEmailError(errorMessage(err));
      else toast.error(errorMessage(err));
    },
  });

  const blocked = create.isPending || !name.trim() || !/.+@.+\..+/.test(email);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add team member</DialogTitle>
          <DialogDescription>
            They will get a temporary password and be asked to change it on first login.
          </DialogDescription>
        </DialogHeader>

        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="member-name">Name</FieldLabel>
            <Input
              id="member-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nandini Rao"
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="member-email">Email</FieldLabel>
            <Input
              id="member-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setEmailError(null);
              }}
              placeholder="name@yarify.app"
              aria-invalid={Boolean(emailError)}
            />
            {emailError ? (
              <FieldDescription className="text-danger-fg">{emailError}</FieldDescription>
            ) : null}
          </Field>

          <Field>
            <FieldLabel htmlFor="member-role">Role</FieldLabel>
            <Select value={role} onValueChange={(v) => setRole(v as AdminRole)}>
              <SelectTrigger id="member-role" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="superadmin">Superadmin</SelectItem>
              </SelectContent>
            </Select>
            <FieldDescription>
              Superadmins can also add, edit and remove team members.
            </FieldDescription>
          </Field>
        </FieldGroup>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => create.mutate()} disabled={blocked}>
            Add member
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditMemberDialog({
  member,
  onOpenChange,
  pending,
  disableRoleChange,
  onSave,
}: {
  member: TeamMember | null;
  onOpenChange: (open: boolean) => void;
  pending: boolean;
  disableRoleChange: boolean;
  onSave: (patch: { name?: string; role?: AdminRole }) => void;
}) {
  const [name, setName] = useState(member?.name ?? "");
  const [role, setRole] = useState<AdminRole>(member?.role ?? "admin");
  const [lastId, setLastId] = useState<string | undefined>(member?.id);

  if (member && member.id !== lastId) {
    setLastId(member.id);
    setName(member.name);
    setRole(member.role);
  }

  return (
    <Dialog open={member !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit {member?.name}</DialogTitle>
          <DialogDescription>{member?.email}</DialogDescription>
        </DialogHeader>

        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="edit-name">Name</FieldLabel>
            <Input id="edit-name" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>

          <Field>
            <FieldLabel htmlFor="edit-role">Role</FieldLabel>
            <Select
              value={role}
              onValueChange={(v) => setRole(v as AdminRole)}
              disabled={disableRoleChange}
            >
              <SelectTrigger id="edit-role" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="superadmin">Superadmin</SelectItem>
              </SelectContent>
            </Select>
            {disableRoleChange ? (
              <FieldDescription>
                {member?.isSelf
                  ? "You cannot change your own role."
                  : "The last superadmin cannot be demoted."}
              </FieldDescription>
            ) : null}
          </Field>
        </FieldGroup>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => onSave({ name, role: disableRoleChange ? undefined : role })}
            disabled={pending || !name.trim()}
          >
            Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The reveal-once dialog. `Done` is the only way out: dismissing it accidentally means the
 * password is gone and the account needs another reset.
 */
function PasswordRevealDialog({
  data,
  onClose,
}: {
  data: { name: string; password: string } | null;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  return (
    <Dialog open={data !== null}>
      <DialogContent
        className="max-w-md"
        showCloseButton={false}
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckIcon className="text-success size-5" />
            {data?.name} is ready
          </DialogTitle>
          <DialogDescription>Share this password with them securely.</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div>
            <p className="text-muted-foreground mb-1.5 text-xs font-medium">
              Temporary password
            </p>
            <div className="flex items-center gap-2">
              <code className="bg-muted flex-1 rounded-md border px-3 py-2 font-mono text-sm">
                {data?.password}
              </code>
              <Button
                variant="outline"
                size="icon"
                aria-label="Copy password"
                onClick={() => {
                  if (!data) return;
                  void navigator.clipboard.writeText(data.password);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
              >
                {copied ? (
                  <CheckIcon className="text-success size-4" />
                ) : (
                  <CopyIcon className="size-4" />
                )}
              </Button>
            </div>
          </div>

          <div className="bg-warn-bg text-warn-fg flex gap-2 rounded-md p-3 text-xs">
            <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" />
            <div className="space-y-1">
              <p className="font-medium">This is shown once and cannot be retrieved.</p>
              <p>
                Passwords are stored as hashes. If it is lost, you will need to reset it
                again. They will be asked to change it on first login.
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => {
              if (!data) return;
              void navigator.clipboard.writeText(
                `Yarify Admin access\nPassword: ${data.password}\nSign in at: ${window.location.origin}/login`,
              );
              toast.success("Invite text copied");
            }}
          >
            Copy invite text
          </Button>
        </div>

        <DialogFooter>
          <Button
            onClick={() => {
              setCopied(false);
              onClose();
            }}
          >
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
