import Link from "next/link";
import { Mail } from "lucide-react";
import { RouteHeading } from "@/components/a11y/route-heading";
import { Button } from "@/components/ui/button";
import { CardContent, CardHeader } from "@/components/ui/card";

export function CheckEmailCard({
  email,
  nextPath = "/workspace",
  hasExplicitNext = false,
}: {
  email?: string;
  nextPath?: string;
  hasExplicitNext?: boolean;
}) {
  const trimmedEmail = email?.trim();
  const backToLoginHref = hasExplicitNext
    ? `/login?next=${encodeURIComponent(nextPath)}`
    : "/login";

  return (
    <>
      <CardHeader className="gap-3">
        <div className="flex size-10 items-center justify-center rounded-md bg-secondary text-primary">
          <Mail className="size-5" aria-hidden="true" />
        </div>
        <RouteHeading className="text-display text-foreground">
          Check your inbox
        </RouteHeading>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <p className="text-sm leading-relaxed text-muted-foreground">
          {trimmedEmail
            ? `We sent a confirmation link to ${trimmedEmail}. Open it on this device to continue.`
            : "We sent a confirmation link to your email address. Open it on this device to continue."}
        </p>

        <Button variant="outline" size="lg" className="w-full" asChild>
          <Link href={backToLoginHref}>Back to log in</Link>
        </Button>
      </CardContent>
    </>
  );
}
