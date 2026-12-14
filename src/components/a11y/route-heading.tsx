"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { cn } from "cn";

type RouteHeadingProps = React.ComponentProps<"h1">;

export function RouteHeading({
  className,
  children,
  ...props
}: RouteHeadingProps) {
  const pathname = usePathname();
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const lastPathnameRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    const isRouteChange =
      lastPathnameRef.current !== null && lastPathnameRef.current !== pathname;
    lastPathnameRef.current = pathname;

    if (
      isRouteChange ||
      !document.activeElement ||
      document.activeElement === document.body
    ) {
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
