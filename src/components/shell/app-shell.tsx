"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { PanelLeft } from "lucide-react";
import { AppSidebar } from "@/components/shell/app-sidebar";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";

function TopBar({ title }: { title: string }) {
  const { toggleSidebar } = useSidebar();

  return (
    <header className="flex h-topbar shrink-0 items-center gap-3 border-b border-border bg-background px-page-x-mobile md:px-page-x">
      <SidebarTrigger aria-label="Open menu" className="size-10 md:hidden" />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Toggle sidebar"
        onClick={toggleSidebar}
        className="hidden md:inline-flex"
      >
        <PanelLeft className="size-[18px]" aria-hidden="true" />
      </Button>

      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbPage className="text-sm font-medium text-foreground">
              {title}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    </header>
  );
}

function getTopBarTitle(pathname: string, fallbackTitle: string): string {
  if (pathname === "/settings" || pathname.startsWith("/settings/")) {
    return "Settings";
  }
  if (pathname === "/roadmap" || pathname.startsWith("/roadmap/")) {
    return "Roadmap";
  }
  if (pathname === "/practice" || pathname.startsWith("/practice/")) {
    return "Practice";
  }
  if (pathname === "/workspace" || pathname.startsWith("/workspace/")) {
    return "Today";
  }
  return fallbackTitle;
}

export function AppShell({
  displayName,
  email,
  pageTitle = "Today",
  children,
}: {
  displayName: string;
  email: string;
  pageTitle?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const resolvedTitle = getTopBarTitle(pathname, pageTitle);
  const [open, setOpen] = React.useState(true);

  React.useEffect(() => {
    const syncBreakpoint = () => {
      const width = window.innerWidth;
      if (width >= 768 && width < 1024) {
        setOpen(false);
      } else if (width >= 1024) {
        setOpen(true);
      }
    };

    syncBreakpoint();

    const tabletQuery = window.matchMedia(
      "(min-width: 768px) and (max-width: 1023px)"
    );
    const desktopQuery = window.matchMedia("(min-width: 1024px)");

    tabletQuery.addEventListener("change", syncBreakpoint);
    desktopQuery.addEventListener("change", syncBreakpoint);

    return () => {
      tabletQuery.removeEventListener("change", syncBreakpoint);
      desktopQuery.removeEventListener("change", syncBreakpoint);
    };
  }, []);

  return (
    <SidebarProvider
      open={open}
      onOpenChange={setOpen}
      style={
        {
          "--sidebar-width": "240px",
          "--sidebar-width-icon": "56px",
        } as React.CSSProperties
      }
    >
      <AppSidebar displayName={displayName} email={email} />
      <SidebarInset className="bg-background">
        <TopBar title={resolvedTitle} />
        <main className="mx-auto w-full max-w-content-max flex-1 px-page-x-mobile py-6 md:px-page-x">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
