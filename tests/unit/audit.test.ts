import { beforeEach, describe, expect, test, vi } from "vitest";

const { mockInsert, mockCreateAdminClient } = vi.hoisted(() => {
  const insert = vi.fn();
  const createAdminClient = vi.fn(() => ({
    from: () => ({
      insert,
    }),
  }));

  return {
    mockInsert: insert,
    mockCreateAdminClient: createAdminClient,
  };
});

vi.mock("server-only", () => ({}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: mockCreateAdminClient,
}));

import {
  assertStudentOwnership,
  recordAuthzDenied,
} from "@/modules/onboarding/audit";

describe("audit helpers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockInsert.mockResolvedValue({ error: null });
  });

  test("recordAuthzDenied inserts authz_denied row via admin client", async () => {
    const ok = await recordAuthzDenied({
      actorStudentId: "student-a",
      resourceType: "student",
      resourceId: "student-b",
      metadata: { operation: "getStudentById" },
    });

    expect(ok).toBe(true);
    expect(mockCreateAdminClient).toHaveBeenCalledTimes(1);
    expect(mockInsert).toHaveBeenCalledWith({
      event_type: "authz_denied",
      actor_student_id: "student-a",
      resource_type: "student",
      resource_id: "student-b",
      metadata: { operation: "getStudentById" },
    });
  });

  test("recordAuthzDenied logs error and returns false when insert fails or throws", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    mockInsert.mockResolvedValueOnce({
      error: { message: "db connection failed" },
    });
    await expect(
      recordAuthzDenied({
        actorStudentId: "student-a",
        resourceType: "student",
        resourceId: "student-b",
      })
    ).resolves.toBe(false);

    mockCreateAdminClient.mockImplementationOnce(() => {
      throw new Error("missing service key");
    });
    await expect(
      recordAuthzDenied({
        actorStudentId: "student-a",
        resourceType: "student",
        resourceId: "student-b",
      })
    ).resolves.toBe(false);

    expect(errorSpy).toHaveBeenCalledTimes(2);
    errorSpy.mockRestore();
  });

  test("assertStudentOwnership succeeds without audit write when actor matches owner", async () => {
    const result = await assertStudentOwnership({
      actorStudentId: "student-a",
      ownerStudentId: "student-a",
      resourceType: "student",
      resourceId: "student-a",
    });

    expect(result).toEqual({ ok: true, data: undefined });
    expect(mockInsert).not.toHaveBeenCalled();
  });

  test("assertStudentOwnership records authz_denied and returns FORBIDDEN on mismatch", async () => {
    const result = await assertStudentOwnership({
      actorStudentId: "student-a",
      ownerStudentId: "student-b",
      resourceType: "target_goal",
      resourceId: "goal-123",
    });

    expect(result).toEqual({
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "We couldn't find that page.",
      },
    });
    expect(mockInsert).toHaveBeenCalledWith({
      event_type: "authz_denied",
      actor_student_id: "student-a",
      resource_type: "target_goal",
      resource_id: "goal-123",
      metadata: {},
    });
  });

  test("assertStudentOwnership still returns FORBIDDEN when audit write fails", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockInsert.mockResolvedValueOnce({
      error: { message: "audit table unavailable" },
    });

    const result = await assertStudentOwnership({
      actorStudentId: "student-a",
      ownerStudentId: "student-b",
      resourceType: "student",
      resourceId: "student-b",
    });

    expect(result).toEqual({
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "We couldn't find that page.",
      },
    });
    expect(errorSpy).toHaveBeenCalledTimes(1);
    errorSpy.mockRestore();
  });

  test("assertStudentOwnership compares UUIDs case-insensitively", async () => {
    const result = await assertStudentOwnership({
      actorStudentId: "11111111-AAAA-BBBB-CCCC-111111111111",
      ownerStudentId: "11111111-aaaa-bbbb-cccc-111111111111",
      resourceType: "student",
      resourceId: "11111111-aaaa-bbbb-cccc-111111111111",
    });

    expect(result).toEqual({ ok: true, data: undefined });
    expect(mockInsert).not.toHaveBeenCalled();
  });

  test("assertStudentOwnership records '(empty)' when resourceId is blank on mismatch", async () => {
    const result = await assertStudentOwnership({
      actorStudentId: "student-a",
      ownerStudentId: "student-b",
      resourceType: "student",
      resourceId: "   ",
    });

    expect(result).toEqual({
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "We couldn't find that page.",
      },
    });
    expect(mockInsert).toHaveBeenCalledWith({
      event_type: "authz_denied",
      actor_student_id: "student-a",
      resource_type: "student",
      resource_id: "(empty)",
      metadata: {},
    });
  });

  test("audit helpers handle non-string runtime inputs without throwing", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      recordAuthzDenied({
        actorStudentId: null as unknown as string,
        resourceType: "student",
        resourceId: 123 as unknown as string,
      })
    ).resolves.toBe(false);

    const ownershipResult = await assertStudentOwnership({
      actorStudentId: "student-a",
      ownerStudentId: null as unknown as string,
      resourceType: "student",
      resourceId: undefined as unknown as string,
    });

    expect(ownershipResult).toEqual({
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "We couldn't find that page.",
      },
    });
    expect(mockInsert).toHaveBeenCalledWith({
      event_type: "authz_denied",
      actor_student_id: "student-a",
      resource_type: "student",
      resource_id: "(empty)",
      metadata: {},
    });
    errorSpy.mockRestore();
  });
});
