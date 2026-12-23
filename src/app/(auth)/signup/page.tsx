import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/auth-card";
import { AuthLayout } from "@/components/auth/auth-layout";
import { parseAuthSearchParams } from "@/modules/onboarding/validation";

export const metadata: Metadata = {
  title: "Sign up",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function SignupPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const { nextPath, hasExplicitNext } = parseAuthSearchParams(params);

  return (
    <AuthLayout>
      <AuthCard
        key="signup"
        mode="signup"
        nextPath={nextPath}
        hasExplicitNext={hasExplicitNext}
      />
    </AuthLayout>
  );
}
