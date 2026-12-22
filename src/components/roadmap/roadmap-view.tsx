"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Flag, ListOrdered } from "lucide-react";
import { RouteHeading } from "@/components/a11y/route-heading";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Progress } from "@/components/ui/progress";
import { WorkspaceLoadErrorAlert } from "@/components/workspace/workspace-load-error-alert";
import { toggleRoadmapMilestoneAction } from "@/modules/roadmap/actions";
import {
  computeItemCompletionPercentage,
  computeOverallRoadmapMastery,
} from "@/modules/roadmap/progress";
import {
  TOPIC_CATEGORY_LABELS,
  type RoadmapGenerationMode,
  type RoadmapItemStatus,
  type RoadmapItemWithProgress,
  type RoadmapPrioritySource,
  type RoadmapWithProgress,
} from "@/modules/roadmap/types";

const GENERATION_MODE_BADGE_LABELS: Record<RoadmapGenerationMode, string> = {
  diagnostic: "Diagnostic calibrated",
  self_rating: "Self-rated",
  default: "Default order",
};

const STATUS_BADGE_LABELS: Record<RoadmapItemStatus, string> = {
  mastered: "Mastered",
  available: "Available",
  locked: "Locked",
};

const PRIORITY_SOURCE_LABELS: Record<RoadmapPrioritySource, string> = {
  diagnostic: "Diagnostic gap",
  self_rating: "Self-rated",
  mock_weak: "Mock recovery",
  default: "Default order",
};

function getStatusBadgeClassName(status: RoadmapItemStatus): string {
  if (status === "mastered") {
    return "border-success/30 bg-success/10 text-success";
  }
  if (status === "locked") {
    return "border-border bg-muted text-muted-foreground";
  }
  return "border-border bg-secondary text-secondary-foreground";
}

function isRecoveryRequired(item: RoadmapItemWithProgress): boolean {
  return (
    item.status !== "mastered" &&
    (item.hasOpenWeakFlag || item.priority_source === "mock_weak")
  );
}

type CommittedOverride = {
  status: RoadmapItemStatus;
  updated_at: string;
};

export function RoadmapView({
  roadmap,
  hasActiveGoal,
  loadError,
}: {
  roadmap: RoadmapWithProgress | null;
  hasActiveGoal: boolean;
  loadError?: string;
}) {
  const router = useRouter();
  const [overridesState, setOverridesState] = React.useState<{
    roadmapRef: RoadmapWithProgress | null;
    byId: Record<string, CommittedOverride>;
  }>({
    roadmapRef: roadmap,
    byId: {},
  });
  const [pendingItemIds, setPendingItemIds] = React.useState<Set<string>>(
    () => new Set()
  );
  const [errorState, setErrorState] = React.useState<{
    roadmapRef: RoadmapWithProgress | null;
    byId: Record<string, string>;
  }>({
    roadmapRef: roadmap,
    byId: {},
  });

  const activeOverrides = React.useMemo(
    () => (overridesState.roadmapRef === roadmap ? overridesState.byId : {}),
    [overridesState, roadmap]
  );

  const activeErrors = React.useMemo(
    () => (errorState.roadmapRef === roadmap ? errorState.byId : {}),
    [errorState, roadmap]
  );

  const items: RoadmapItemWithProgress[] = React.useMemo(() => {
    if (!roadmap) {
      return [];
    }
    return roadmap.items.map((current) => {
      const override = activeOverrides[current.id];
      if (!override) {
        return current;
      }
      return {
        ...current,
        status: override.status,
        updated_at: override.updated_at,
        hasOpenWeakFlag:
          override.status === "mastered" ? false : current.hasOpenWeakFlag,
        completionPercentage: computeItemCompletionPercentage(
          override.status,
          current.solvedItemsCount,
          current.totalItemsCount
        ),
      };
    });
  }, [roadmap, activeOverrides]);

  async function handleToggle(item: RoadmapItemWithProgress) {
    if (item.status === "locked" || pendingItemIds.has(item.id)) {
      return;
    }

    const nextMastered = item.status !== "mastered";
    setPendingItemIds((prev) => {
      const next = new Set(prev);
      next.add(item.id);
      return next;
    });
    setErrorState((prev) => {
      const base = prev.roadmapRef === roadmap ? { ...prev.byId } : {};
      delete base[item.id];
      return { roadmapRef: roadmap, byId: base };
    });

    try {
      const result = await toggleRoadmapMilestoneAction({
        roadmapItemId: item.id,
        mastered: nextMastered,
      });

      if (!result.ok) {
        setErrorState((prev) => {
          const base = prev.roadmapRef === roadmap ? prev.byId : {};
          return {
            roadmapRef: roadmap,
            byId: {
              ...base,
              [item.id]: result.error.message,
            },
          };
        });
        return;
      }

      const committed = result.data;
      setOverridesState((prev) => {
        const base = prev.roadmapRef === roadmap ? prev.byId : {};
        return {
          roadmapRef: roadmap,
          byId: {
            ...base,
            [committed.id]: {
              status: committed.status,
              updated_at: committed.updated_at,
            },
          },
        };
      });
      router.refresh();
    } catch {
      setErrorState((prev) => {
        const base = prev.roadmapRef === roadmap ? prev.byId : {};
        return {
          roadmapRef: roadmap,
          byId: {
            ...base,
            [item.id]: "Something went wrong on our side. Try again.",
          },
        };
      });
    } finally {
      setPendingItemIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  }

  if (loadError) {
    return (
      <div className="flex flex-col gap-6">
        <RouteHeading className="text-h1 text-foreground">Roadmap</RouteHeading>
        <WorkspaceLoadErrorAlert
          title="Roadmap unavailable"
          message={loadError}
        />
      </div>
    );
  }

  if (!roadmap) {
    return (
      <div className="flex flex-col gap-6">
        <RouteHeading className="text-h1 text-foreground">Roadmap</RouteHeading>
        <Empty className="border border-border bg-card">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ListOrdered aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>
              {hasActiveGoal ? "No roadmap yet" : "Set a target goal first"}
            </EmptyTitle>
            <EmptyDescription>
              {hasActiveGoal
                ? "Appears after your diagnostic."
                : "Appears after your diagnostic. Set your target goal on Today to get started."}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild variant={hasActiveGoal ? "outline" : "default"}>
              <Link href="/workspace">Go to Today</Link>
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    );
  }

  const { masteredCount, totalCount, overallCompletionPercentage } =
    computeOverallRoadmapMastery(items);
  const recoveryItems = items.filter(isRecoveryRequired);

  return (
    <div className="flex flex-col gap-6">
      <RouteHeading className="text-h1 text-foreground">Roadmap</RouteHeading>

      <Card>
        <CardHeader className="gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>
              <h2 className="text-xl font-semibold text-foreground">
                Overall mastery
              </h2>
            </CardTitle>
            <Badge
              variant="outline"
              className="rounded-md border-border bg-card text-[13px] text-foreground"
            >
              {GENERATION_MODE_BADGE_LABELS[roadmap.roadmap.generation_mode]}
            </Badge>
          </div>
          <CardDescription className="flex flex-wrap items-center justify-between gap-2">
            <span className="tabular-nums">
              {masteredCount} of {totalCount} mastered
            </span>
            <span className="font-medium text-foreground tabular-nums">
              {overallCompletionPercentage}%
            </span>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Progress
            value={overallCompletionPercentage}
            aria-label="Overall roadmap mastery"
          />
        </CardContent>
      </Card>

      {recoveryItems.length > 0 ? (
        <Alert className="border-highlight bg-highlight-soft text-highlight-foreground">
          <Flag className="size-4" aria-hidden="true" />
          <AlertTitle>Recovery focus at the top of your queue</AlertTitle>
          <AlertDescription className="text-foreground/85">
            <span className="tabular-nums">
              {recoveryItems.length}{" "}
              {recoveryItems.length === 1 ? "topic needs" : "topics need"}
            </span>{" "}
            recovery from recent mocks:{" "}
            {recoveryItems.map((item) => item.topic.title).join(", ")}.
          </AlertDescription>
        </Alert>
      ) : null}

      <Accordion type="multiple" className="flex flex-col gap-3">
        {items.map((item) => {
          const isMastered = item.status === "mastered";
          const isLocked = item.status === "locked";
          const isPending = pendingItemIds.has(item.id);
          const needsRecovery = isRecoveryRequired(item);
          const itemError = activeErrors[item.id] ?? null;

          return (
            <AccordionItem
              key={item.id}
              value={item.id}
              className="rounded-lg border border-border bg-card px-4 last:border-b"
            >
              <div className="flex items-start gap-2">
                <div className="flex min-h-11 min-w-11 shrink-0 items-center justify-center pt-1.5">
                  <Checkbox
                    checked={isMastered}
                    disabled={isLocked || isPending}
                    aria-label={
                      isMastered
                        ? `Mark ${item.topic.title} as available`
                        : `Mark ${item.topic.title} as mastered`
                    }
                    onCheckedChange={() => {
                      void handleToggle(item);
                    }}
                  />
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-2 pb-4">
                  <AccordionTrigger className="pt-4 pb-0 hover:no-underline">
                    <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2 pr-2">
                      <span className="flex min-w-0 items-baseline gap-2.5">
                        <span className="shrink-0 text-sm font-medium text-muted-foreground tabular-nums">
                          {item.position}.
                        </span>
                        <span className="text-base font-medium text-foreground">
                          {item.topic.title}
                        </span>
                      </span>

                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-muted-foreground">
                          {TOPIC_CATEGORY_LABELS[item.topic.category]}
                        </span>
                        {needsRecovery ? (
                          <Badge
                            variant="outline"
                            className="border-highlight bg-highlight-soft text-highlight-foreground"
                          >
                            Needs recovery
                          </Badge>
                        ) : null}
                        <Badge
                          variant="outline"
                          className={getStatusBadgeClassName(item.status)}
                        >
                          {STATUS_BADGE_LABELS[item.status]}
                        </Badge>
                      </span>
                    </span>
                  </AccordionTrigger>

                  <div className="flex items-center gap-3 pr-6">
                    <Progress
                      value={item.completionPercentage}
                      aria-label={`${item.topic.title} completion`}
                      className="flex-1"
                    />
                    <span className="w-10 shrink-0 text-right text-xs font-medium text-muted-foreground tabular-nums">
                      {item.completionPercentage}%
                    </span>
                  </div>
                </div>
              </div>

              {itemError ? (
                <div className="pb-3">
                  <Alert
                    variant="destructive"
                    className="border-destructive/30 bg-destructive-surface"
                  >
                    <AlertCircle className="size-4" aria-hidden="true" />
                    <AlertDescription className="text-destructive">
                      {itemError}
                    </AlertDescription>
                  </Alert>
                </div>
              ) : null}

              <AccordionContent className="border-t border-border pt-3 pl-13 text-sm text-muted-foreground">
                <div className="flex flex-col gap-2">
                  <p className="text-foreground/90">{item.topic.description}</p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                    <span className="tabular-nums">
                      Est. {item.topic.estimated_minutes} min
                    </span>
                    <span>
                      Priority: {PRIORITY_SOURCE_LABELS[item.priority_source]}
                    </span>
                    <span className="tabular-nums">
                      {item.totalItemsCount > 0
                        ? `${item.solvedItemsCount} of ${item.totalItemsCount} items solved`
                        : "0 published items"}
                    </span>
                  </div>
                  {isLocked ? (
                    <p className="text-xs text-muted-foreground">
                      Locked until earlier milestones are ready.
                    </p>
                  ) : null}
                  <div className="pt-1">
                    <Button asChild variant="outline" size="sm">
                      <Link
                        href={`/practice?topic=${encodeURIComponent(item.topic.id)}`}
                      >
                        Practice this topic
                      </Link>
                    </Button>
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    </div>
  );
}
