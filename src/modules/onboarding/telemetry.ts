import "server-only";
import { createClient } from "@/lib/supabase/server";
import {
  TELEMETRY_EVENT_NAMES,
  type ActionError,
  type ActionResult,
  type TelemetryEventName,
  type TelemetryEventProps,
} from "./types";

const VALID_TELEMETRY_EVENT_NAMES = new Set<string>(TELEMETRY_EVENT_NAMES);

export const MAX_TELEMETRY_PROPS_DEPTH = 16;

export const FORBIDDEN_TELEMETRY_PROP_KEYS = new Set<string>([
  "name",
  "email",
  "firstname",
  "displayname",
  "fullname",
  "givenname",
  "lastname",
  "familyname",
  "phone",
  "useremail",
]);

function normalizeTelemetryKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function isValidTelemetryEventName(
  name: string
): name is TelemetryEventName {
  return VALID_TELEMETRY_EVENT_NAMES.has(name);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function hasCustomToJson(value: object): boolean {
  return typeof (value as { toJSON?: unknown }).toJSON === "function";
}

/**
 * Recursively checks telemetry props for forbidden PII keys.
 * Returns the first offending key found, or `null` if clean.
 */
export function findForbiddenTelemetryPropKey(
  value: unknown,
  seen = new Set<object>(),
  depth = 0
): string | null {
  if (depth > MAX_TELEMETRY_PROPS_DEPTH) {
    return null;
  }

  if (typeof value !== "object" || value === null) {
    return null;
  }

  if (seen.has(value)) {
    return null;
  }
  seen.add(value);

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findForbiddenTelemetryPropKey(item, seen, depth + 1);
      if (found) return found;
    }
    return null;
  }

  for (const [key, nested] of Object.entries(value)) {
    if (FORBIDDEN_TELEMETRY_PROP_KEYS.has(normalizeTelemetryKey(key))) {
      return key;
    }
    const found = findForbiddenTelemetryPropKey(nested, seen, depth + 1);
    if (found) return found;
  }

  return null;
}

function validateTelemetryPropsValue(
  value: unknown,
  seen: Set<object>,
  depth: number
): ActionError | null {
  if (depth > MAX_TELEMETRY_PROPS_DEPTH) {
    return {
      code: "INVALID_TELEMETRY_PROPS",
      message: `Telemetry props exceed maximum nesting depth of ${MAX_TELEMETRY_PROPS_DEPTH}.`,
    };
  }

  if (
    value === null ||
    value === undefined ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return null;
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      return {
        code: "INVALID_TELEMETRY_PROPS",
        message: "Telemetry props must not contain non-finite numbers.",
      };
    }
    return null;
  }

  if (typeof value !== "object") {
    return {
      code: "INVALID_TELEMETRY_PROPS",
      message: "Telemetry props must contain only JSON-serializable values.",
    };
  }

  if (seen.has(value)) {
    return {
      code: "INVALID_TELEMETRY_PROPS",
      message: "Telemetry props must not contain circular references.",
    };
  }
  seen.add(value);

  if (hasCustomToJson(value)) {
    return {
      code: "INVALID_TELEMETRY_PROPS",
      message: "Telemetry props must not contain objects with custom toJSON().",
    };
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const err = validateTelemetryPropsValue(item, seen, depth + 1);
      if (err) return err;
    }
    seen.delete(value);
    return null;
  }

  if (!isPlainObject(value)) {
    return {
      code: "INVALID_TELEMETRY_PROPS",
      message: "Telemetry props must contain only plain JSON objects.",
    };
  }

  for (const [key, nested] of Object.entries(value)) {
    if (FORBIDDEN_TELEMETRY_PROP_KEYS.has(normalizeTelemetryKey(key))) {
      return {
        code: "PII_NOT_ALLOWED",
        message: `Telemetry props must not include PII key "${key}".`,
      };
    }
    const err = validateTelemetryPropsValue(nested, seen, depth + 1);
    if (err) return err;
  }

  seen.delete(value);
  return null;
}

/**
 * Records an `AD-11` telemetry event via the authenticated SSR Supabase client
 * and `SECURITY DEFINER` `log_event()` RPC. Rejects unknown names, non-JSON props, and PII keys.
 */
export async function logTelemetryEvent(
  name: TelemetryEventName,
  props: TelemetryEventProps = {}
): Promise<ActionResult<void>> {
  if (!isValidTelemetryEventName(name)) {
    return {
      ok: false,
      error: {
        code: "INVALID_TELEMETRY_EVENT",
        message: "Invalid telemetry event name.",
      },
    };
  }

  if (!isPlainObject(props) || hasCustomToJson(props)) {
    return {
      ok: false,
      error: {
        code: "INVALID_TELEMETRY_PROPS",
        message: "Telemetry props must be a plain JSON object.",
      },
    };
  }

  const validationError = validateTelemetryPropsValue(props, new Set(), 0);
  if (validationError) {
    return {
      ok: false,
      error: validationError,
    };
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.rpc("log_event", {
      event_name: name,
      event_props: props,
    });

    if (error) {
      console.error(`logTelemetryEvent(${name}) failed:`, error);
      return {
        ok: false,
        error: {
          code: "TELEMETRY_FAILED",
          message: "Could not record telemetry event.",
        },
      };
    }

    return { ok: true, data: undefined };
  } catch (error) {
    console.error(`logTelemetryEvent(${name}) threw:`, error);
    return {
      ok: false,
      error: {
        code: "TELEMETRY_FAILED",
        message: "Could not record telemetry event.",
      },
    };
  }
}
