"use client";

import Link from "next/link";
import { ListOrdered } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  TOPIC_CATEGORY_LABELS,
  type RoadmapGenerationMode,
  type RoadmapWithItems,
} from "@/modules/roadmap/types";
import { WorkspaceLoadErrorAlert } from "./workspace-load-error-alert";

const GENERATION_MODE_BADGE_LABELS: Record<RoadmapGenerationMode, string> = {
  diagnostic: "Diagnostic calibrated",
  self_rating: "Self-rated",
  default: "Default order",
};

const GENERATION_MODE_DESCRIPTIONS: Record<RoadmapGenerationMode, string> = {
  diagnostic: "prioritized from your diagnostic results.",
  self_rating: "ordered from your skill self-ratings.",
  default: "ordered for your target tier.",
};

export function RoadmapPreviewCard({
  roadmap,
  loadError,
}: {
  roadmap: RoadmapWithItems | null;
  loadError?: string;
}) {
  if (loadError) {
    return (
      <WorkspaceLoadErrorAlert title="Your roadmap" message={loadError} />
    );
  }

  if (!roadmap) {
    return null;
  }

  const totalCount = roadmap.items.length;
  const upcomingItems = roadmap.items
    .filter((item) => item.status === "available")
    .slice(0, 4);
  const allMastered =
    totalCount > 0 && roadmap.items.every((item) => item.status === "mastered");

  return (
    <Card>
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <ListOrdered
              className="size-5 text-muted-foreground"
              aria-hidden="true"
            />
            <h2 className="text-xl font-semibold text-foreground">
              Your roadmap
            </h2>
          </CardTitle>

          <Badge
            variant="outline"
            className="rounded-md border-border bg-card text-[13px] text-foreground"
          >
            {GENERATION_MODE_BADGE_LABELS[roadmap.roadmap.generation_mode]}
          </Badge>
        </div>

        <CardDescription>
          <span className="tabular-nums">
            {totalCount} {totalCount === 1 ? "topic" : "topics"}
          </span>{" "}
          {GENERATION_MODE_DESCRIPTIONS[roadmap.roadmap.generation_mode]}
        </CardDescription>
      </CardHeader>

      <CardContent>
        {upcomingItems.length > 0 ? (
          <ol className="flex flex-col divide-y divide-border border-t border-border">
            {upcomingItems.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-3 last:pb-0"
              >
                <div className="flex min-w-0 items-baseline gap-3">
                  <span className="w-5 shrink-0 text-sm font-medium text-muted-foreground tabular-nums">
                    {item.position}.
                  </span>
                  <span className="text-sm font-medium text-foreground">
                    {item.topic.title}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {item.status !== "mastered" &&
                  item.priority_source === "mock_weak" ? (
                    <Badge
                      variant="outline"
                      className="border-warning/30 bg-warning/10 text-warning"
                    >
                      Needs recovery
                    </Badge>
                  ) : null}
                  <span className="text-xs font-medium text-muted-foreground">
                    {TOPIC_CATEGORY_LABELS[item.topic.category]}
                  </span>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="border-t border-border pt-3 text-sm text-muted-foreground">
            {allMastered
              ? "All topics mastered."
              : "No available topics right now."}
          </p>
        )}
      </CardContent>

      <CardFooter className="border-t border-border pt-4">
        <Button asChild variant="outline">
          <Link href="/roadmap">View full roadmap</Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
