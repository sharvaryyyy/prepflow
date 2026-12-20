import type { Metadata } from "next";
import { RouteHeading } from "@/components/a11y/route-heading";
import { DeleteAccountCard } from "@/components/settings/delete-account-card";
import { requireStudentOrRedirect } from "@/modules/onboarding/require-student";

export const metadata: Metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  await requireStudentOrRedirect("/settings");

  return (
    <div className="flex flex-col gap-6">
      <RouteHeading className="text-h1 text-foreground">
        Settings
      </RouteHeading>

      <DeleteAccountCard />
    </div>
  );
}
