import type { Metadata } from "next";
import { PracticeCatalogView } from "@/components/practice/practice-catalog-view";
import { requireStudentOrRedirect } from "@/modules/onboarding/require-student";
import { listPracticeCatalog } from "@/modules/practice";

export const metadata: Metadata = {
  title: "Practice",
};

type PracticeSearchParams = {
  topic?: string | string[];
  difficulty?: string | string[];
  status?: string | string[];
  category?: string | string[];
};

function readSingleParam(
  value: string | string[] | undefined
): string | undefined {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      if (typeof entry === "string") {
        const trimmed = entry.trim();
        if (trimmed.length > 0) {
          return trimmed;
        }
      }
    }
  }
  return undefined;
}

function buildPracticeNextPath(params: {
  topic?: string;
  difficulty?: string;
  status?: string;
  category?: string;
}): string {
  const qs = new URLSearchParams();
  if (params.topic) qs.set("topic", params.topic);
  if (params.difficulty) qs.set("difficulty", params.difficulty);
  if (params.status) qs.set("status", params.status);
  if (params.category) qs.set("category", params.category);
  const serialized = qs.toString();
  return serialized.length > 0 ? `/practice?${serialized}` : "/practice";
}

export default async function PracticePage({
  searchParams,
}: {
  searchParams?: Promise<PracticeSearchParams>;
}) {
  const resolvedParams = (await searchParams) ?? {};
  const topic = readSingleParam(resolvedParams.topic);
  const difficulty = readSingleParam(resolvedParams.difficulty);
  const status = readSingleParam(resolvedParams.status);
  const category = readSingleParam(resolvedParams.category);

  await requireStudentOrRedirect(
    buildPracticeNextPath({ topic, difficulty, status, category })
  );

  const catalogResult = await listPracticeCatalog({
    topicModuleId: topic,
    difficulty,
    solveStatus: status,
    category,
  });

  if (!catalogResult.ok) {
    console.error(
      "PracticePage failed to load practice catalog:",
      catalogResult.error
    );
    return (
      <PracticeCatalogView
        catalog={null}
        loadError={catalogResult.error.message}
      />
    );
  }

  return <PracticeCatalogView catalog={catalogResult.data} />;
}
