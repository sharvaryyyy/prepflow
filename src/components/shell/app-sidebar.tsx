"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarCheck, Code2, Map } from "lucide-react";
import { PrepFlowMark } from "@/components/brand/prepflow-mark";
import { AccountMenu } from "@/components/shell/account-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";

export function AppSidebar({
  displayName,
  email,
}: {
  displayName: string;
  email: string;
}) {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();
  const closeMobileDrawer = () => {
    if (isMobile) {
      setOpenMobile(false);
    }
  };
  const isTodayActive =
    pathname === "/workspace" || pathname.startsWith("/workspace/");
  const isRoadmapActive =
    pathname === "/roadmap" || pathname.startsWith("/roadmap/");
  const isPracticeActive =
    pathname === "/practice" || pathname.startsWith("/practice/");

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-topbar justify-center border-b border-sidebar-border px-3">
        <Link
          href="/workspace"
          onClick={closeMobileDrawer}
          className="inline-flex items-center gap-2 rounded-md px-1.5 py-1 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          aria-label="PrepFlow Today"
        >
          <PrepFlowMark
            className="gap-2.5 [&>span]:group-data-[collapsible=icon]:hidden"
          />
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  isActive={isTodayActive}
                  tooltip="Today"
                  className={
                    isTodayActive
                      ? "h-10 bg-sidebar-accent font-medium text-sidebar-accent-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                      : "h-10 text-muted-foreground hover:bg-accent hover:text-foreground"
                  }
                >
                  <Link href="/workspace" onClick={closeMobileDrawer}>
                    <CalendarCheck
                      className="size-[18px]"
                      aria-hidden="true"
                    />
                    <span>Today</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  isActive={isRoadmapActive}
                  tooltip="Roadmap"
                  className={
                    isRoadmapActive
                      ? "h-10 bg-sidebar-accent font-medium text-sidebar-accent-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                      : "h-10 text-muted-foreground hover:bg-accent hover:text-foreground"
                  }
                >
                  <Link href="/roadmap" onClick={closeMobileDrawer}>
                    <Map className="size-[18px]" aria-hidden="true" />
                    <span>Roadmap</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  isActive={isPracticeActive}
                  tooltip="Practice"
                  className={
                    isPracticeActive
                      ? "h-10 bg-sidebar-accent font-medium text-sidebar-accent-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                      : "h-10 text-muted-foreground hover:bg-accent hover:text-foreground"
                  }
                >
                  <Link href="/practice" onClick={closeMobileDrawer}>
                    <Code2 className="size-[18px]" aria-hidden="true" />
                    <span>Practice</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <AccountMenu displayName={displayName} email={email} />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
