import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { badgeVariants } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { CardHeader, CardTitle, CardAction } from "@/components/ui/card";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SidebarMenuSkeleton, SidebarProvider } from "@/components/ui/sidebar";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

describe("UI primitives design & edge contracts", () => {
  test("FieldError skips empty/undefined entries and avoids empty alert list", () => {
    const { container, rerender } = render(
      <FieldError errors={[undefined, { message: "" }]} />
    );
    expect(container.querySelector('[role="alert"]')).toBeNull();

    rerender(
      <FieldError errors={[undefined, { message: "Required field." }]} />
    );
    expect(screen.getByRole("alert").textContent).toBe("Required field.");
    expect(container.querySelector("ul")).toBeNull();
  });

  test("Alert destructive uses surface tokens without truncating AlertTitle", () => {
    render(
      <Alert variant="destructive">
        <AlertTitle>Long alert heading</AlertTitle>
        <AlertDescription>Actionable detail.</AlertDescription>
      </Alert>
    );
    const alert = screen.getByRole("alert");
    expect(alert.className).toContain("bg-destructive-surface");
    expect(screen.getByText("Long alert heading").className).not.toContain(
      "line-clamp-1"
    );
  });

  test("Button, Badge, Tabs, Input, CardHeader, and SidebarMenuSkeleton obey token & purity rules", () => {
    expect(buttonVariants({ variant: "destructive" })).toContain(
      "text-destructive-foreground"
    );
    expect(badgeVariants({ variant: "destructive" })).toContain(
      "text-destructive-foreground"
    );

    render(
      <div>
        <Input aria-label="Email input" />
        <CardHeader>
          <CardTitle>Title</CardTitle>
          <CardAction>Action</CardAction>
        </CardHeader>
        <Tabs defaultValue="a">
          <TabsList>
            <TabsTrigger value="a">Tab A</TabsTrigger>
          </TabsList>
        </Tabs>
        <SidebarProvider>
          <SidebarMenuSkeleton showIcon />
        </SidebarProvider>
      </div>
    );

    const input = screen.getByLabelText("Email input");
    expect(input.className).toContain("bg-card");
    expect(input.className).not.toContain("shadow-xs");
    expect(input.className).not.toContain("disabled:pointer-events-none");

    const trigger = screen.getByRole("tab", { name: "Tab A" });
    expect(trigger.className).toContain("text-muted-foreground");
    expect(trigger.className).not.toContain("text-foreground/60");

    const skeletonText = document.querySelector(
      '[data-sidebar="menu-skeleton-text"]'
    ) as HTMLElement | null;
    expect(skeletonText?.style.getPropertyValue("--skeleton-width")).toBe(
      "70%"
    );
  });
});
