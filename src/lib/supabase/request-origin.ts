const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

function isValidHostHeader(hostCandidate: string): boolean {
  if (!hostCandidate || /[\s/\\@?#]/.test(hostCandidate)) {
    return false;
  }
  try {
    const parsed = new URL(`https://${hostCandidate}`);
    return (
      !parsed.username &&
      !parsed.password &&
      parsed.pathname === "/" &&
      !parsed.search &&
      !parsed.hash &&
      parsed.host.toLowerCase() === hostCandidate.toLowerCase()
    );
  } catch {
    return false;
  }
}

export function parseOriginCandidate(candidate: string): string | undefined {
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return undefined;
    }
    return parsed.origin;
  } catch {
    return undefined;
  }
}

export function getConfiguredSiteOrigin(): string | undefined {
  const configured =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() || process.env.SITE_URL?.trim();
  if (!configured) return undefined;
  return parseOriginCandidate(configured);
}

/**
 * Resolves a trusted public origin from request/action headers without blindly
 * honoring unvalidated cross-origin `Origin` headers.
 */
export function resolveOriginFromHeaders(headerStore: {
  get(name: string): string | null;
}): string | undefined {
  const configuredOrigin = getConfiguredSiteOrigin();
  if (configuredOrigin) {
    return configuredOrigin;
  }

  const forwardedHost = headerStore
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const host = headerStore.get("host")?.split(",")[0]?.trim();
  const firstHost = forwardedHost || host;

  if (firstHost) {
    if (!isValidHostHeader(firstHost)) {
      return undefined;
    }

    const rawProto = headerStore.get("x-forwarded-proto")?.split(",")[0]?.trim();
    let proto: "http" | "https";
    if (rawProto === "http" || rawProto === "https") {
      proto = rawProto;
    } else {
      const hostname = new URL(`https://${firstHost}`).hostname.toLowerCase();
      proto = LOOPBACK_HOSTS.has(hostname) ? "http" : "https";
    }

    const hostOrigin = parseOriginCandidate(`${proto}://${firstHost}`);
    const originHeader = headerStore.get("origin")?.trim();
    if (originHeader && originHeader !== "null") {
      const parsedOrigin = parseOriginCandidate(originHeader);
      if (parsedOrigin && hostOrigin && parsedOrigin === hostOrigin) {
        return parsedOrigin;
      }
    }
    return hostOrigin;
  }

  const originHeader = headerStore.get("origin")?.trim();
  if (originHeader && originHeader !== "null") {
    const parsedOrigin = parseOriginCandidate(originHeader);
    if (parsedOrigin) {
      const hostname = new URL(parsedOrigin).hostname.toLowerCase();
      if (LOOPBACK_HOSTS.has(hostname)) {
        return parsedOrigin;
      }
    }
  }

  return undefined;
}

export function resolveRequestOrigin(request: {
  url: string;
  headers: { get(name: string): string | null };
}): string {
  return resolveOriginFromHeaders(request.headers) ?? new URL(request.url).origin;
}
