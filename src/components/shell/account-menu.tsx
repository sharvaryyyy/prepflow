"use client";

import * as React from "react";
import Link from "next/link";
import {
  ChevronsUpDown,
  LogOut,
  Monitor,
  Moon,
  Settings,
  Sun,
} from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { signOutAction } from "@/modules/onboarding/actions";

const emptySubscribe = () => () => {};

function getInitial(displayName: string, email: string): string {
  const safeName = typeof displayName === "string" ? displayName.trim() : "";
  const safeEmail = typeof email === "string" ? email.trim() : "";
  const source = safeName || safeEmail;
  const firstChar = source ? Array.from(source)[0] : "";
  return firstChar ? firstChar.toUpperCase() : "S";
}

export function AccountMenu({
  displayName,
  email,
}: {
  displayName: string;
  email: string;
}) {
  const { isMobile, setOpenMobile } = useSidebar();
  const { theme, setTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [isPending, startTransition] = React.useTransition();

  const safeName = typeof displayName === "string" ? displayName.trim() : "";
  const safeEmail = typeof email === "string" ? email.trim() : "";
  const label = safeName || "Student";
  const initial = getInitial(safeName, safeEmail);

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              aria-label="Account menu"
              className="data-[state=open]:bg-accent data-[state=open]:text-accent-foreground"
            >
              <Avatar className="size-8 rounded-full">
                <AvatarFallback className="rounded-full bg-secondary font-medium text-foreground">
                  {initial}
                </AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium text-foreground">
                  {label}
                </span>
                <span className="truncate text-[13px] text-muted-foreground">
                  {email}
                </span>
              </div>
              <ChevronsUpDown
                className="ml-auto size-4 text-muted-foreground"
                aria-hidden="true"
              />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-60 rounded-lg"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={6}
          >
            <DropdownMenuLabel className="p-0 font-normal">
              <div className="flex items-center gap-2.5 px-2 py-1.5 text-left text-sm">
                <Avatar className="size-8 rounded-full">
                  <AvatarFallback className="rounded-full bg-secondary font-medium text-foreground">
                    {initial}
                  </AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium text-foreground">
                    {label}
                  </span>
                  <span className="truncate text-[13px] text-muted-foreground">
                    {email}
                  </span>
                </div>
              </div>
            </DropdownMenuLabel>

            <DropdownMenuSeparator />

            <DropdownMenuLabel className="text-[13px] font-medium text-muted-foreground">
              Theme
            </DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={mounted ? (theme ?? "system") : "system"}
              onValueChange={(value) => setTheme(value)}
            >
              <DropdownMenuRadioItem value="light">
                <Sun className="size-4" aria-hidden="true" />
                <span>Light</span>
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="dark">
                <Moon className="size-4" aria-hidden="true" />
                <span>Dark</span>
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="system">
                <Monitor className="size-4" aria-hidden="true" />
                <span>System</span>
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>

            <DropdownMenuSeparator />

            <DropdownMenuItem
              asChild
              onSelect={() => {
                if (isMobile) {
                  setOpenMobile(false);
                }
              }}
            >
              <Link href="/settings">
                <Settings className="size-4" aria-hidden="true" />
                <span>Settings</span>
              </Link>
            </DropdownMenuItem>

            <DropdownMenuItem
              disabled={isPending}
              onSelect={(event) => {
                event.preventDefault();
                startTransition(async () => {
                  try {
                    await signOutAction();
                  } catch (error) {
                    if (
                      typeof error === "object" &&
                      error !== null &&
                      "digest" in error &&
                      typeof (error as { digest?: unknown }).digest ===
                        "string" &&
                      (error as { digest: string }).digest.startsWith(
                        "NEXT_REDIRECT"
                      )
                    ) {
                      throw error;
                    }
                    toast.error("Something went wrong on our side. Try again.");
                  }
                });
              }}
            >
              <LogOut className="size-4" aria-hidden="true" />
              <span>{isPending ? "Signing out…" : "Sign out"}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
