import { beforeEach, describe, expect, test, vi } from "vitest";

const { mockRpc } = vi.hoisted(() => {
  const rpc = vi.fn();
  return { mockRpc: rpc };
});

vi.mock("server-only", () => ({}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    rpc: mockRpc,
  }),
}));

import {
  findForbiddenTelemetryPropKey,
  logTelemetryEvent,
} from "@/modules/onboarding/telemetry";
import {
  TELEMETRY_EVENT_NAMES,
  type TelemetryEventName,
} from "@/modules/onboarding/types";

describe("telemetry helpers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRpc.mockResolvedValue({ data: null, error: null });
  });

  test("accepts all 11 AD-11 event names and calls supabase.rpc('log_event')", async () => {
    expect(TELEMETRY_EVENT_NAMES).toHaveLength(11);

    for (const eventName of TELEMETRY_EVENT_NAMES) {
      const result = await logTelemetryEvent(eventName, { source: "test" });
      expect(result).toEqual({ ok: true, data: undefined });
    }

    expect(mockRpc).toHaveBeenCalledTimes(11);
    expect(mockRpc).toHaveBeenCalledWith("log_event", {
      event_name: "onboarding_started",
      event_props: { source: "test" },
    });
  });

  test("rejects unknown event names before calling supabase.rpc", async () => {
    const result = await logTelemetryEvent(
      "not_a_valid_event" as TelemetryEventName,
      { step: 1 }
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("INVALID_TELEMETRY_EVENT");
    }
    expect(mockRpc).not.toHaveBeenCalled();
  });

  test("rejects forbidden PII keys at top level, nested objects, arrays, and normalized variants", async () => {
    const piiCases: Array<Record<string, unknown>> = [
      { name: "Aarav" },
      { email: "aarav@college.edu" },
      { first_name: "Aarav" },
      { display_name: "Aarav" },
      { full_name: "Aarav Sharma" },
      { given_name: "Aarav" },
      { last_name: "Sharma" },
      { family_name: "Sharma" },
      { phone: "+919999999999" },
      { user_email: "aarav@college.edu" },
      { "first-name": "Aarav" },
      { "full-name": "Aarav Sharma" },
      { nested: { Email: "aarav@college.edu" } },
      { items: [{ ok: true }, { first_name: "Priya" }] },
      { firstName: "Priya" },
    ];

    for (const props of piiCases) {
      const result = await logTelemetryEvent("onboarding_started", props);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe("PII_NOT_ALLOWED");
      }
    }

    expect(mockRpc).not.toHaveBeenCalled();
  });

  test("rejects custom toJSON(), non-JSON values, excessive nesting, and handles circular objects safely", async () => {
    const arrayResult = await logTelemetryEvent(
      "onboarding_started",
      ["bad"] as unknown as Record<string, unknown>
    );
    expect(arrayResult.ok).toBe(false);
    if (!arrayResult.ok) {
      expect(arrayResult.error.code).toBe("INVALID_TELEMETRY_PROPS");
    }

    const toJsonTop = await logTelemetryEvent("onboarding_started", {
      toJSON: () => ({ email: "leak@college.edu" }),
    });
    expect(toJsonTop.ok).toBe(false);
    if (!toJsonTop.ok) {
      expect(toJsonTop.error.code).toBe("INVALID_TELEMETRY_PROPS");
    }

    const toJsonNested = await logTelemetryEvent("onboarding_started", {
      nested: { toJSON: () => ({ name: "leak" }) },
    });
    expect(toJsonNested.ok).toBe(false);
    if (!toJsonNested.ok) {
      expect(toJsonNested.error.code).toBe("INVALID_TELEMETRY_PROPS");
    }

    for (const badProps of [
      { big: BigInt(1) },
      { fn: () => "x" },
      { sym: Symbol("s") },
      { nan: Number.NaN },
      { date: new Date() },
    ]) {
      const res = await logTelemetryEvent("onboarding_started", badProps);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe("INVALID_TELEMETRY_PROPS");
      }
    }

    let deep: Record<string, unknown> = { leaf: 1 };
    for (let i = 0; i < 18; i += 1) {
      deep = { child: deep };
    }
    const deepRes = await logTelemetryEvent("onboarding_started", deep);
    expect(deepRes.ok).toBe(false);
    if (!deepRes.ok) {
      expect(deepRes.error.code).toBe("INVALID_TELEMETRY_PROPS");
    }

    const circular: Record<string, unknown> = { step: 1 };
    circular.self = circular;
    expect(findForbiddenTelemetryPropKey(circular)).toBeNull();
    const circularRes = await logTelemetryEvent("onboarding_started", circular);
    expect(circularRes.ok).toBe(false);
    if (!circularRes.ok) {
      expect(circularRes.error.code).toBe("INVALID_TELEMETRY_PROPS");
    }

    expect(mockRpc).not.toHaveBeenCalled();
  });

  test("logs error and returns TELEMETRY_FAILED when supabase.rpc fails or throws", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: "42501", message: "Not authenticated" },
    });
    const rpcErr = await logTelemetryEvent("onboarding_started");
    expect(rpcErr.ok).toBe(false);
    if (!rpcErr.ok) {
      expect(rpcErr.error.code).toBe("TELEMETRY_FAILED");
    }

    mockRpc.mockRejectedValueOnce(new Error("network failure"));
    const rpcThrow = await logTelemetryEvent("onboarding_started");
    expect(rpcThrow.ok).toBe(false);
    if (!rpcThrow.ok) {
      expect(rpcThrow.error.code).toBe("TELEMETRY_FAILED");
    }

    expect(errorSpy).toHaveBeenCalledTimes(2);
    errorSpy.mockRestore();
  });
});
