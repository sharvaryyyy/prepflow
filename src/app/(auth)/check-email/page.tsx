import type { Metadata } from "next";
import { AuthLayout } from "@/components/auth/auth-layout";
import { CheckEmailCard } from "@/components/auth/check-email-card";
import { parseAuthSearchParams } from "@/modules/onboarding/validation";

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
  const { nextPath, hasExplicitNext, emailParam } =
    parseAuthSearchParams(params);

  return (
    <AuthLayout>
      <CheckEmailCard
        email={emailParam || undefined}
        nextPath={nextPath}
        hasExplicitNext={hasExplicitNext}
      />
    </AuthLayout>
  );
}
