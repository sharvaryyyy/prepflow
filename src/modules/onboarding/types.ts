export type ActionError = {
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
};

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: ActionError };

export type StudentStatus = "onboarding" | "active" | "paused";

export type StudentRecord = {
  id: string;
  display_name: string;
  status: StudentStatus;
  created_at: string;
  updated_at: string;
};
