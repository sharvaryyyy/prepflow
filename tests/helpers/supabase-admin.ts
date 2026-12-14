import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { requireEnv } from "./env";

export const TEST_USER_TAG_KEY = "prepflow_test";

export function createTestAdminClient(): SupabaseClient {
  const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
  const serviceRoleKey = requireEnv("SUPABASE_SERVICE_ROLE_KEY");

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export function createTestAnonClient(): SupabaseClient {
  const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
  const anonKey = requireEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");

  return createClient(url, anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export async function createTaggedTestUser(
  admin: SupabaseClient,
  options: {
    email: string;
    password: string;
    emailConfirm?: boolean;
    userMetadata?: Record<string, unknown>;
  }
) {
  const { data, error } = await admin.auth.admin.createUser({
    email: options.email,
    password: options.password,
    email_confirm: options.emailConfirm ?? false,
    user_metadata: {
      ...options.userMetadata,
      [TEST_USER_TAG_KEY]: true,
    },
  });

  if (error || !data.user) {
    throw new Error(
      `Failed to create tagged test user ${options.email}: ${error?.message ?? "unknown error"}`
    );
  }

  return data.user;
}

export async function deleteTaggedTestUsers(
  admin: SupabaseClient,
  userIds: string[]
): Promise<void> {
  const uniqueIds = [...new Set(userIds.filter(Boolean))];

  for (const userId of uniqueIds) {
    const { data } = await admin.auth.admin.getUserById(userId);
    const user = data.user;
    if (!user) continue;

    const isTagged =
      user.user_metadata?.[TEST_USER_TAG_KEY] === true ||
      Boolean(user.email?.includes("+prepflow-test-"));

    if (!isTagged) {
      throw new Error(
        `Refusing to delete non-test user ${userId} (${user.email ?? "no email"})`
      );
    }

    await admin.auth.admin.deleteUser(userId);
  }
}

export async function deleteTaggedTestUserByEmail(
  admin: SupabaseClient,
  email: string
): Promise<void> {
  if (!email.includes("+prepflow-test-")) {
    throw new Error(`Refusing to delete non-test email ${email}`);
  }

  const perPage = 1000;
  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage,
    });
    if (error) return;

    const matches = data.users.filter(
      (user) => user.email?.toLowerCase() === email.toLowerCase()
    );

    for (const user of matches) {
      await admin.auth.admin.deleteUser(user.id);
    }

    if (data.users.length < perPage) {
      break;
    }
  }
}
