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
  if (Array.isArray(value) && typeof value[0] === "string") {
    const trimmed = value[0].trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  return undefined;
}

export default async function PracticePage({
  searchParams,
}: {
  searchParams?: Promise<PracticeSearchParams>;
}) {
  await requireStudentOrRedirect("/practice");

  const resolvedParams = (await searchParams) ?? {};
  const catalogResult = await listPracticeCatalog({
    topicModuleId: readSingleParam(resolvedParams.topic),
    difficulty: readSingleParam(resolvedParams.difficulty),
    solveStatus: readSingleParam(resolvedParams.status),
    category: readSingleParam(resolvedParams.category),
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
