import type { Metadata } from "next";
import { AuthLayout } from "@/components/auth/auth-layout";
import { CheckEmailCard } from "@/components/auth/check-email-card";
import { getSafeNextPath } from "@/modules/onboarding/validation";

export const metadata: Metadata = {
  title: "Check your email",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function CheckEmailPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const email = typeof params.email === "string" ? params.email : undefined;
  const rawNext = typeof params.next === "string" ? params.next : undefined;
  const nextPath = getSafeNextPath(rawNext, "/workspace");

  return (
    <AuthLayout>
      <CheckEmailCard
        email={email}
        nextPath={nextPath}
        hasExplicitNext={Boolean(rawNext)}
      />
    </AuthLayout>
  );
}
