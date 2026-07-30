"use client";

import { useQuery } from "@tanstack/react-query";
import {
  FileTextIcon,
  LayoutDashboardIcon,
  MegaphoneIcon,
  ScrollTextIcon,
  SettingsIcon,
  ShieldCheckIcon,
  UsersIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { searchUsers } from "@/lib/api/endpoints/users";
import { keys } from "@/lib/api/keys";
import { StatusBadge } from "@/components/status-badge";

const PAGES = [
  { label: "Dashboard", href: "/", icon: LayoutDashboardIcon },
  { label: "Users", href: "/users", icon: UsersIcon },
  { label: "Reviews", href: "/reviews", icon: ShieldCheckIcon },
  { label: "Push notifications", href: "/marketing/push", icon: MegaphoneIcon },
  { label: "Prompts", href: "/content/prompts", icon: FileTextIcon },
  { label: "Languages", href: "/content/languages", icon: FileTextIcon },
  { label: "Audit log", href: "/audit", icon: ScrollTextIcon },
  { label: "Settings", href: "/settings", icon: SettingsIcon },
];

/** Cmd+K. Searches users by name, phone, email or id and jumps straight to the detail. */
export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const { data: users = [], isFetching } = useQuery({
    queryKey: keys.users.search(query),
    queryFn: () => searchUsers(query),
    enabled: open && query.trim().length >= 2,
  });

  const go = (href: string) => {
    onOpenChange(false);
    setQuery("");
    router.push(href);
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Search"
      description="Find a user or jump to a screen"
    >
      <CommandInput
        placeholder="Search users by name, phone, email or ID…"
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        {query.trim().length >= 2 ? (
          <>
            {isFetching ? (
              <CommandEmpty>Searching…</CommandEmpty>
            ) : users.length === 0 ? (
              <CommandEmpty>No users match that.</CommandEmpty>
            ) : (
              <CommandGroup heading="Users">
                {users.map((u) => (
                  <CommandItem
                    key={u.id}
                    // Composite value so cmdk's own filtering keeps the row visible for
                    // whatever the admin typed: name, email, phone or id.
                    value={[u.name, u.email, u.phoneMasked, u.id].filter(Boolean).join(" ")}
                    onSelect={() => go(`/users/${u.id}`)}
                    className="gap-3"
                  >
                    <UsersIcon className="size-4 opacity-60" />
                    <span className="font-medium">{u.name}</span>
                    <span className="text-muted-foreground text-xs">
                      {u.age} · {u.locationLabel ?? "No location"}
                    </span>
                    <StatusBadge status={u.status} className="ml-auto text-[10px]" />
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            <CommandSeparator />
          </>
        ) : null}

        <CommandGroup heading="Go to">
          {PAGES.map((p) => (
            <CommandItem key={p.href} value={p.label} onSelect={() => go(p.href)}>
              <p.icon className="size-4 opacity-60" />
              {p.label}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
