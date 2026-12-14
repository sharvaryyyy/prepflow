import * as React from "react";
import { PrepFlowMark } from "@/components/brand/prepflow-mark";
import { Card } from "@/components/ui/card";

export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="bg-graph-paper flex min-h-svh flex-col items-center justify-center px-4 py-10">
      <div className="mb-6 flex justify-center">
        <PrepFlowMark />
      </div>
      <Card className="w-full max-w-auth-card">{children}</Card>
    </main>
  );
}
