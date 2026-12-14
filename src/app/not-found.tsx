import type { Metadata } from "next";
import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export const metadata: Metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-4 py-12">
      <Empty className="max-w-md border border-border bg-card">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FileQuestion
              className="size-6 text-muted-foreground"
              aria-hidden="true"
            />
          </EmptyMedia>
          <EmptyTitle>
            <h1 className="text-h1 text-foreground">
              We couldn&apos;t find that page.
            </h1>
          </EmptyTitle>
          <EmptyDescription>
            Check the web address or return to Today.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild size="default">
            <Link href="/workspace">Go to Today</Link>
          </Button>
        </EmptyContent>
      </Empty>
    </main>
  );
}
