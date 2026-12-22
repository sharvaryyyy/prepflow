"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { CheckCircle2, Circle, CircleDot, Code2 } from "lucide-react";
import { RouteHeading } from "@/components/a11y/route-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { WorkspaceLoadErrorAlert } from "@/components/workspace/workspace-load-error-alert";
import type {
  PracticeCatalogFilters,
  PracticeCatalogResult,
  PracticeDifficulty,
  PracticeFormat,
  PracticeSolveStatus,
} from "@/modules/practice/types";
import {
  TOPIC_CATEGORY_LABELS,
  TOPIC_MODULE_CATEGORIES,
  type TopicModule,
  type TopicModuleCategory,
} from "@/modules/roadmap/types";

const DIFFICULTY_LABELS: Record<PracticeDifficulty, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

const DIFFICULTY_BADGE_CLASSES: Record<PracticeDifficulty, string> = {
  easy: "border-success/30 bg-success/10 text-success",
  medium: "border-warning/30 bg-warning/10 text-warning",
  hard: "border-destructive/30 bg-destructive-surface text-destructive",
};

const FORMAT_LABELS: Record<PracticeFormat, string> = {
  coding: "Coding",
  concept: "Concept",
  mcq: "MCQ",
};

const SOLVE_STATUS_LABELS: Record<PracticeSolveStatus, string> = {
  solved: "Solved",
  attempted: "Attempted",
  unsolved: "Unsolved",
};

function formatEstimatedDuration(seconds: number): string {
  if (seconds < 60) {
    return `${seconds} sec`;
  }
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  if (remainingSeconds === 0) {
    return `${minutes} min`;
  }
  return `${minutes}m ${remainingSeconds}s`;
}

function buildFilterUrl(
  pathname: string,
  filters: PracticeCatalogFilters
): string {
  const params = new URLSearchParams();
  if (filters.category) {
    params.set("category", filters.category);
  }
  if (filters.topicModuleId) {
    params.set("topic", filters.topicModuleId);
  }
  if (filters.difficulty) {
    params.set("difficulty", filters.difficulty);
  }
  if (filters.solveStatus) {
    params.set("status", filters.solveStatus);
  }
  const qs = params.toString();
  return qs.length > 0 ? `${pathname}?${qs}` : pathname;
}

function groupTopicsByCategory(
  topics: readonly TopicModule[]
): Array<{ category: (typeof TOPIC_MODULE_CATEGORIES)[number]; items: TopicModule[] }> {
  return TOPIC_MODULE_CATEGORIES.map((category) => ({
    category,
    items: topics.filter((topic) => topic.category === category),
  })).filter((group) => group.items.length > 0);
}

function SolveStatusCell({ status }: { status: PracticeSolveStatus }) {
  if (status === "solved") {
    return (
      <span className="inline-flex items-center gap-1.5 font-medium text-success">
        <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
        <span>{SOLVE_STATUS_LABELS.solved}</span>
      </span>
    );
  }
  if (status === "attempted") {
    return (
      <span className="inline-flex items-center gap-1.5 font-medium text-warning">
        <CircleDot className="size-4 shrink-0" aria-hidden="true" />
        <span>{SOLVE_STATUS_LABELS.attempted}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
      <Circle className="size-4 shrink-0" aria-hidden="true" />
      <span>{SOLVE_STATUS_LABELS.unsolved}</span>
    </span>
  );
}

export function PracticeCatalogView({
  catalog,
  loadError,
}: {
  catalog: PracticeCatalogResult | null;
  loadError?: string;
}) {
  const router = useRouter();
  const pathname = usePathname() || "/practice";
  const serverFilters = catalog?.appliedFilters;
  const [filterState, setFilterState] = React.useState<{
    syncedFrom: PracticeCatalogFilters | undefined;
    values: PracticeCatalogFilters;
  }>(() => ({
    syncedFrom: serverFilters,
    values: serverFilters ?? {},
  }));
  const filtersRef = React.useRef<PracticeCatalogFilters>(serverFilters ?? {});

  React.useEffect(() => {
    filtersRef.current = serverFilters ?? {};
  }, [serverFilters]);

  const localFilters =
    filterState.syncedFrom === serverFilters
      ? filterState.values
      : (serverFilters ?? {});

  if (loadError || !catalog) {
    const resolvedErrorMessage =
      loadError && loadError.trim().length > 0
        ? loadError
        : "Something went wrong on our side. Try again.";
    return (
      <div className="flex flex-col gap-6">
        <RouteHeading className="text-h1 text-foreground">Practice</RouteHeading>
        <WorkspaceLoadErrorAlert
          title="Practice catalog unavailable"
          message={resolvedErrorMessage}
        />
      </div>
    );
  }

  const { entries, topics, totalPublishedCount } = catalog;
  const visibleTopics = localFilters.category
    ? topics.filter((topic) => topic.category === localFilters.category)
    : topics;
  const groupedTopics = groupTopicsByCategory(visibleTopics);
  const hasActiveFilters = Boolean(
    localFilters.category ||
      localFilters.topicModuleId ||
      localFilters.difficulty ||
      localFilters.solveStatus
  );

  function pushFilters(nextFilters: PracticeCatalogFilters) {
    filtersRef.current = nextFilters;
    setFilterState({
      syncedFrom: serverFilters,
      values: nextFilters,
    });
    router.push(buildFilterUrl(pathname, nextFilters));
  }

  function handleCategoryChange(value: string) {
    const nextCategory =
      value === "all" ? undefined : (value as TopicModuleCategory);
    const currentTopicId = filtersRef.current.topicModuleId;
    const currentTopic = currentTopicId
      ? topics.find((topic) => topic.id === currentTopicId)
      : undefined;
    const keepTopic =
      currentTopic && (!nextCategory || currentTopic.category === nextCategory);

    pushFilters({
      ...filtersRef.current,
      category: nextCategory,
      topicModuleId: keepTopic ? currentTopicId : undefined,
    });
  }

  function handleTopicChange(value: string) {
    pushFilters({
      ...filtersRef.current,
      category: undefined,
      topicModuleId: value === "all" ? undefined : value,
    });
  }

  function handleDifficultyChange(value: string) {
    pushFilters({
      ...filtersRef.current,
      difficulty:
        value === "all" ? undefined : (value as PracticeDifficulty),
    });
  }

  function handleSolveStatusChange(value: string) {
    pushFilters({
      ...filtersRef.current,
      solveStatus:
        value === "all" ? undefined : (value as PracticeSolveStatus),
    });
  }

  function handleClearFilters() {
    pushFilters({});
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <RouteHeading className="text-h1 text-foreground">Practice</RouteHeading>
        <p className="text-sm text-muted-foreground tabular-nums">
          Showing {entries.length} of {totalPublishedCount} problems
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-3">
        <Select
          value={localFilters.category ?? "all"}
          onValueChange={handleCategoryChange}
        >
          <SelectTrigger
            aria-label="Filter by category"
            className="w-full sm:w-[170px]"
          >
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {TOPIC_MODULE_CATEGORIES.map((category) => (
              <SelectItem key={category} value={category}>
                {TOPIC_CATEGORY_LABELS[category]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={localFilters.topicModuleId ?? "all"}
          onValueChange={handleTopicChange}
        >
          <SelectTrigger
            aria-label="Filter by topic"
            className="w-full sm:w-[240px]"
          >
            <SelectValue placeholder="All topics" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All topics</SelectItem>
            {groupedTopics.map((group) => (
              <SelectGroup key={group.category}>
                <SelectLabel>
                  {TOPIC_CATEGORY_LABELS[group.category]}
                </SelectLabel>
                {group.items.map((topic) => (
                  <SelectItem key={topic.id} value={topic.id}>
                    {topic.title}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={localFilters.difficulty ?? "all"}
          onValueChange={handleDifficultyChange}
        >
          <SelectTrigger
            aria-label="Filter by difficulty"
            className="w-full sm:w-[170px]"
          >
            <SelectValue placeholder="All difficulties" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All difficulties</SelectItem>
            <SelectItem value="easy">Easy</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="hard">Hard</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={localFilters.solveStatus ?? "all"}
          onValueChange={handleSolveStatusChange}
        >
          <SelectTrigger
            aria-label="Filter by solve status"
            className="w-full sm:w-[170px]"
          >
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="solved">Solved</SelectItem>
            <SelectItem value="attempted">Attempted</SelectItem>
            <SelectItem value="unsolved">Unsolved</SelectItem>
          </SelectContent>
        </Select>

        {hasActiveFilters ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleClearFilters}
          >
            Clear filters
          </Button>
        ) : null}
      </div>

      {entries.length === 0 ? (
        <Empty className="border border-border bg-card">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Code2 aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>
              {hasActiveFilters ? "No matching problems" : "No problems available"}
            </EmptyTitle>
            <EmptyDescription>
              {hasActiveFilters
                ? "No curated problems match your current filters. Clear filters to view the full problem bank."
                : "Curated practice problems are not available yet."}
            </EmptyDescription>
          </EmptyHeader>
          {hasActiveFilters ? (
            <EmptyContent>
              <Button
                type="button"
                variant="outline"
                onClick={handleClearFilters}
              >
                Clear filters
              </Button>
            </EmptyContent>
          ) : null}
        </Empty>
      ) : (
        <div className="rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Problem</TableHead>
                <TableHead>Topic</TableHead>
                <TableHead>Difficulty</TableHead>
                <TableHead>Format</TableHead>
                <TableHead>Est. time</TableHead>
                <TableHead className="pr-4">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((entry) => (
                <TableRow key={entry.item.id}>
                  <TableCell className="pl-4 whitespace-normal">
                    <span className="font-medium text-foreground">
                      {entry.item.title}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-foreground">
                        {entry.topic.title}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {TOPIC_CATEGORY_LABELS[entry.topic.category]}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={DIFFICULTY_BADGE_CLASSES[entry.item.difficulty]}
                    >
                      {DIFFICULTY_LABELS[entry.item.difficulty]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <span className="text-sm text-muted-foreground">
                      {FORMAT_LABELS[entry.item.format]}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="text-sm text-muted-foreground tabular-nums">
                      {formatEstimatedDuration(entry.item.estimated_seconds)}
                    </span>
                  </TableCell>
                  <TableCell className="pr-4">
                    <SolveStatusCell status={entry.solveStatus} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
