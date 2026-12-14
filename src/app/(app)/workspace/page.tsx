import type { Metadata } from "next";
import { RouteHeading } from "@/components/a11y/route-heading";
import { Card, CardContent } from "@/components/ui/card";
import { requireStudentOrRedirect } from "@/modules/onboarding/require-student";
import { logTelemetryEvent } from "@/modules/onboarding/telemetry";
import { formatWorkspaceGreeting } from "@/modules/onboarding/validation";

export const metadata: Metadata = {
  title: "Today",
};

export default async function WorkspacePage() {
  const { student } = await requireStudentOrRedirect("/workspace");

  if (student.status === "onboarding") {
    try {
      const telemetryResult = await logTelemetryEvent("onboarding_started");
      if (!telemetryResult.ok) {
        console.error(
          "Failed to record onboarding_started telemetry:",
          telemetryResult.error
        );
      }
    } catch (error) {
      console.error("Failed to record onboarding_started telemetry:", error);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <RouteHeading className="text-h1 text-foreground">
        {formatWorkspaceGreeting(student.display_name)}
      </RouteHeading>

      <Card>
        <CardContent>
          <p className="text-base text-muted-foreground">
            Your workspace is ready. Your starting point comes next.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
