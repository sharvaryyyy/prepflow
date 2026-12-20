import { beforeEach, describe, expect, test, vi } from "vitest";

const {
  mockRequireStudent,
  mockAssertStudentOwnership,
  mockDeleteUser,
  mockFrom,
  mockUpdate,
  mockActorEq,
  mockResourceEq,
  mockResourceIlike,
  mockCreateAdminClient,
  callOrder,
} = vi.hoisted(() => {
  const order: string[] = [];
  const requireStudent = vi.fn();
  const assertStudentOwnership = vi.fn();
  const deleteUser = vi.fn<
    (id: string) => Promise<{
      data: { user: null };
      error: { message: string; status?: number; code?: string } | null;
    }>
  >();

  const actorEq = vi.fn<() => Promise<{ error: { message: string } | null }>>();
  const resourceIlike =
    vi.fn<() => Promise<{ error: { message: string } | null }>>();
  const resourceEq = vi.fn(() => ({
    ilike: resourceIlike,
  }));

  const update = vi.fn((payload: Record<string, unknown>) => {
    if ("actor_student_id" in payload) {
      return { eq: actorEq };
    }
    return { eq: resourceEq };
  });

  const from = vi.fn((): { update: typeof update } => ({
    update,
  }));

  const createAdminClient = vi.fn(() => ({
    from,
    auth: {
      admin: {
        deleteUser,
      },
    },
  }));

  return {
    mockRequireStudent: requireStudent,
    mockAssertStudentOwnership: assertStudentOwnership,
    mockDeleteUser: deleteUser,
    mockFrom: from,
    mockUpdate: update,
    mockActorEq: actorEq,
    mockResourceEq: resourceEq,
    mockResourceIlike: resourceIlike,
    mockCreateAdminClient: createAdminClient,
    callOrder: order,
  };
});

vi.mock("server-only", () => ({}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: mockCreateAdminClient,
}));

vi.mock("@/modules/onboarding/require-student", () => ({
  requireStudent: mockRequireStudent,
}));

vi.mock("@/modules/onboarding/audit", () => ({
  assertStudentOwnership: mockAssertStudentOwnership,
}));

import {
  deleteStudentAccount,
  hashStudentIdForAudit,
} from "@/modules/onboarding/account-deletion";

const AUTH_STUDENT = {
  user: { id: "11111111-1111-4111-8111-111111111111" },
  student: {
    id: "11111111-1111-4111-8111-111111111111",
    display_name: "Aarav",
    status: "onboarding" as const,
    timezone: "Asia/Kolkata",
    timezone_captured_at: null,
    created_at: "2026-12-14T00:00:00Z",
    updated_at: "2026-12-14T00:00:00Z",
  },
};

describe("hashStudentIdForAudit", () => {
  test("produces deterministic sha256:<hex> hash independent of whitespace and case", () => {
    const lower = hashStudentIdForAudit("11111111-aaaa-bbbb-cccc-111111111111");
    const upper = hashStudentIdForAudit("  11111111-AAAA-BBBB-CCCC-111111111111  ");

    expect(lower).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(lower).toBe(upper);
  });
});

describe("deleteStudentAccount", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    callOrder.length = 0;

    mockActorEq.mockImplementation(async () => {
      callOrder.push("updateActorAudit");
      return { error: null };
    });
    mockResourceIlike.mockImplementation(async () => {
      callOrder.push("updateResourceAudit");
      return { error: null };
    });
    mockResourceEq.mockImplementation(() => ({
      ilike: mockResourceIlike,
    }));
    mockUpdate.mockImplementation((payload: Record<string, unknown>) => {
      if ("actor_student_id" in payload) {
        return { eq: mockActorEq };
      }
      return { eq: mockResourceEq };
    });
    mockFrom.mockImplementation(() => ({
      update: mockUpdate,
    }));
    mockDeleteUser.mockImplementation(async () => {
      callOrder.push("deleteUser");
      return { data: { user: null }, error: null };
    });

    mockRequireStudent.mockResolvedValue({ ok: true, data: AUTH_STUDENT });
    mockAssertStudentOwnership.mockImplementation(
      async ({
        actorStudentId,
        ownerStudentId,
      }: {
        actorStudentId: string;
        ownerStudentId: string;
      }) => {
        if (actorStudentId.toLowerCase() === ownerStudentId.toLowerCase()) {
          return { ok: true, data: undefined };
        }
        return {
          ok: false,
          error: {
            code: "FORBIDDEN",
            message: "We couldn't find that page.",
          },
        };
      }
    );
  });

  test("returns requireStudent error with zero admin calls when unauthenticated or unconfirmed", async () => {
    mockRequireStudent.mockResolvedValueOnce({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Your session ended." },
    });

    const unauth = await deleteStudentAccount();
    expect(unauth).toEqual({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Your session ended." },
    });

    mockRequireStudent.mockResolvedValueOnce({
      ok: false,
      error: { code: "EMAIL_UNCONFIRMED", message: "Confirm your email first." },
    });

    const unconf = await deleteStudentAccount();
    expect(unconf).toEqual({
      ok: false,
      error: { code: "EMAIL_UNCONFIRMED", message: "Confirm your email first." },
    });

    expect(mockCreateAdminClient).not.toHaveBeenCalled();
    expect(mockDeleteUser).not.toHaveBeenCalled();
  });

  test("blocks mismatched target deletion identity via assertStudentOwnership without touching DB or auth", async () => {
    const result = await deleteStudentAccount(
      "22222222-2222-4222-8222-222222222222"
    );

    expect(result).toEqual({
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "We couldn't find that page.",
      },
    });
    expect(mockAssertStudentOwnership).toHaveBeenCalledWith({
      actorStudentId: AUTH_STUDENT.user.id,
      ownerStudentId: "22222222-2222-4222-8222-222222222222",
      resourceType: "student",
      resourceId: "22222222-2222-4222-8222-222222222222",
      metadata: { operation: "deleteStudentAccount" },
    });
    expect(mockCreateAdminClient).not.toHaveBeenCalled();
    expect(mockDeleteUser).not.toHaveBeenCalled();
  });

  test("anonymizes actor and case-insensitive wildcard-escaped student resource audit rows before calling deleteUser", async () => {
    const expectedHash = hashStudentIdForAudit(AUTH_STUDENT.user.id);
    const result = await deleteStudentAccount();

    expect(result).toEqual({ ok: true, data: undefined });
    expect(callOrder).toEqual([
      "updateActorAudit",
      "updateResourceAudit",
      "deleteUser",
    ]);

    expect(mockUpdate).toHaveBeenNthCalledWith(1, {
      actor_student_id: null,
      actor_hash: expectedHash,
    });
    expect(mockActorEq).toHaveBeenCalledWith(
      "actor_student_id",
      AUTH_STUDENT.user.id
    );
    expect(mockUpdate).toHaveBeenNthCalledWith(2, {
      resource_id: expectedHash,
    });
    expect(mockResourceEq).toHaveBeenCalledWith("resource_type", "student");
    expect(mockResourceIlike).toHaveBeenCalledWith(
      "resource_id",
      AUTH_STUDENT.user.id
    );
    expect(mockDeleteUser).toHaveBeenCalledWith(AUTH_STUDENT.user.id);

    // Escapes SQL LIKE wildcards when filtering resource_id with ilike.
    mockRequireStudent.mockResolvedValueOnce({
      ok: true,
      data: {
        user: { id: "user_100%\\id" },
        student: { ...AUTH_STUDENT.student, id: "user_100%\\id" },
      },
    });
    await deleteStudentAccount();
    expect(mockResourceIlike).toHaveBeenLastCalledWith(
      "resource_id",
      "user\\_100\\%\\\\id"
    );
  });

  test("aborts before deleteUser if actor or resource audit anonymization fails", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    mockFrom.mockImplementationOnce(
      () =>
        ({
          update: () => ({
            eq: async () => ({ error: { message: "audit actor update failed" } }),
          }),
        }) as unknown as ReturnType<typeof mockFrom>
    );

    const actorFail = await deleteStudentAccount();
    expect(actorFail).toEqual({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Something went wrong on our side. Try again.",
      },
    });
    expect(mockDeleteUser).not.toHaveBeenCalled();

    mockFrom
      .mockImplementationOnce(
        () =>
          ({
            update: () => ({
              eq: async () => ({ error: null }),
            }),
          }) as unknown as ReturnType<typeof mockFrom>
      )
      .mockImplementationOnce(
        () =>
          ({
            update: () => ({
              eq: () => ({
                ilike: async () => ({
                  error: { message: "audit resource update failed" },
                }),
              }),
            }),
          }) as unknown as ReturnType<typeof mockFrom>
      );

    const resourceFail = await deleteStudentAccount();
    expect(resourceFail).toEqual({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Something went wrong on our side. Try again.",
      },
    });
    expect(mockDeleteUser).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  test("returns SERVICE_UNAVAILABLE if deleteUser fails or throws", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    mockDeleteUser.mockResolvedValueOnce({
      data: { user: null },
      error: { message: "auth admin error", status: 500 },
    });

    const errResult = await deleteStudentAccount();
    expect(errResult).toEqual({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Something went wrong on our side. Try again.",
      },
    });

    mockDeleteUser.mockRejectedValueOnce(new Error("network drop"));
    const thrownResult = await deleteStudentAccount();
    expect(thrownResult).toEqual({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Something went wrong on our side. Try again.",
      },
    });

    expect(mockDeleteUser).toHaveBeenCalledTimes(2);
    errorSpy.mockRestore();
  });

  test("treats 404 or user_not_found from deleteUser as idempotent success", async () => {
    mockDeleteUser.mockResolvedValueOnce({
      data: { user: null },
      error: { message: "User not found", status: 404 },
    });

    await expect(deleteStudentAccount()).resolves.toEqual({
      ok: true,
      data: undefined,
    });

    mockDeleteUser.mockResolvedValueOnce({
      data: { user: null },
      error: { message: "User not found", code: "user_not_found" },
    });

    await expect(deleteStudentAccount()).resolves.toEqual({
      ok: true,
      data: undefined,
    });
    expect(mockDeleteUser).toHaveBeenCalledTimes(2);
  });
});
