import * as React from "react";
import { AppShell } from "@/components/shell/app-shell";
import { requireStudentOrRedirect } from "@/modules/onboarding/require-student";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, student } = await requireStudentOrRedirect("/workspace");

  return (
    <AppShell
      displayName={student.display_name}
      email={user.email ?? ""}
      pageTitle="Today"
    >
      {children}
    </AppShell>
  );
}
