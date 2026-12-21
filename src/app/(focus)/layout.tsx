import * as React from "react";
import { requireStudentOrRedirect } from "@/modules/onboarding/require-student";

export default async function FocusLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireStudentOrRedirect("/diagnostic");

  return (
    <div className="min-h-svh bg-background text-foreground">{children}</div>
  );
}
