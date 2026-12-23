"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { cn } from "cn";

type RouteHeadingProps = React.ComponentProps<"h1">;

let lastCommittedPathname: string | null = null;

/**
 * Resets module-level navigation history for isolated unit tests.
 */
export function resetRouteHeadingHistory() {
  lastCommittedPathname = null;
}

export function RouteHeading({
  className,
  children,
  ...props
}: RouteHeadingProps) {
  const pathname = usePathname();
  const headingRef = React.useRef<HTMLHeadingElement>(null);

  React.useEffect(() => {
    const previous = lastCommittedPathname;
    lastCommittedPathname = pathname;

    if (previous !== null && previous !== pathname) {
      headingRef.current?.focus({ preventScroll: true });
    }
  }, [pathname]);

  return (
    <h1
      ref={headingRef}
      tabIndex={-1}
      className={cn("outline-none", className)}
      {...props}
    >
      {children}
    </h1>
  );
}
