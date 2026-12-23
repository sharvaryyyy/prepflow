"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { RouteHeading } from "@/components/a11y/route-heading";
import { GoogleIcon } from "@/components/auth/google-icon";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CardContent, CardHeader } from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { createClient } from "@/lib/supabase/client";
import {
  loginWithEmailAction,
  resendConfirmationAction,
  signupWithEmailAction,
} from "@/modules/onboarding/actions";
import { AUTH_MESSAGES } from "@/modules/onboarding/errors";
import {
  validateEmail,
  validateFirstName,
  validatePassword,
} from "@/modules/onboarding/validation";

const AUTH_EMAIL_STORAGE_KEY = "prepflow:auth-email";
const RESEND_COOLDOWN_SECONDS = 60;
const authEmailListeners = new Set<() => void>();

function subscribeAuthEmail(listener: () => void) {
  authEmailListeners.add(listener);
  return () => {
    authEmailListeners.delete(listener);
  };
}

function notifyAuthEmailListeners() {
  authEmailListeners.forEach((listener) => listener());
}

function getStoredAuthEmailSnapshot(): string {
  try {
    return window.sessionStorage.getItem(AUTH_EMAIL_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

type FieldErrors = {
  firstName?: string;
  email?: string;
  password?: string;
};

type ServerError = {
  code: string;
  message: string;
};

export function AuthCard({
  mode,
  nextPath,
  hasExplicitNext = false,
  initialError,
  initialEmail = "",
  signedOut = false,
  deleted = false,
}: {
  mode: "login" | "signup";
  nextPath: string;
  hasExplicitNext?: boolean;
  initialError?: ServerError;
  initialEmail?: string;
  signedOut?: boolean;
  deleted?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [googlePending, setGooglePending] = React.useState(false);
  const [resendPending, setResendPending] = React.useState(false);

  const [firstName, setFirstName] = React.useState("");
  const [emailInput, setEmailInput] = React.useState(initialEmail);
  const [hasEditedEmail, setHasEditedEmail] = React.useState(false);
  const storedEmail = React.useSyncExternalStore(
    subscribeAuthEmail,
    getStoredAuthEmailSnapshot,
    () => ""
  );
  const email = hasEditedEmail
    ? emailInput
    : initialEmail || storedEmail || emailInput;
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);

  const [hasSubmitted, setHasSubmitted] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({});
  const [serverError, setServerError] = React.useState<ServerError | null>(
    initialError ?? null
  );
  const [showResend, setShowResend] = React.useState(
    initialError?.code === "EMAIL_NOT_CONFIRMED"
  );
  const [cooldownSeconds, setCooldownSeconds] = React.useState(0);

  const initialErrorKey = initialError
    ? `${initialError.code}:${initialError.message}`
    : "";
  const [prevInitialErrorKey, setPrevInitialErrorKey] =
    React.useState(initialErrorKey);
  const [prevInitialEmail, setPrevInitialEmail] = React.useState(initialEmail);

  if (prevInitialErrorKey !== initialErrorKey) {
    setPrevInitialErrorKey(initialErrorKey);
    setServerError(initialError ?? null);
    setShowResend(initialError?.code === "EMAIL_NOT_CONFIRMED");
  }

  if (prevInitialEmail !== initialEmail) {
    setPrevInitialEmail(initialEmail);
    if (initialEmail) {
      setHasEditedEmail(false);
      setEmailInput(initialEmail);
    }
  }

  const firstNameRef = React.useRef<HTMLInputElement>(null);
  const emailRef = React.useRef<HTMLInputElement>(null);
  const passwordRef = React.useRef<HTMLInputElement>(null);
  const signedOutToastShownRef = React.useRef(false);
  const deletedToastShownRef = React.useRef(false);
  const offlineToastShownRef = React.useRef(false);
  const submitLockRef = React.useRef(false);

  React.useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        submitLockRef.current = false;
        setGooglePending(false);
      }
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  React.useEffect(() => {
    if (initialEmail) {
      try {
        window.sessionStorage.setItem(AUTH_EMAIL_STORAGE_KEY, initialEmail);
      } catch {
        // Ignore storage access errors.
      }
    }
  }, [initialEmail]);

  React.useEffect(() => {
    if (!deleted || deletedToastShownRef.current) return;
    deletedToastShownRef.current = true;
    try {
      window.sessionStorage.removeItem(AUTH_EMAIL_STORAGE_KEY);
    } catch {
      // Ignore storage access errors.
    }
    notifyAuthEmailListeners();
    setHasEditedEmail(true);
    setEmailInput("");
    toast("Account deleted.");
    router.replace(
      hasExplicitNext
        ? `/login?next=${encodeURIComponent(nextPath)}`
        : "/login"
    );
  }, [deleted, router, hasExplicitNext, nextPath]);

  React.useEffect(() => {
    if (deleted || !signedOut || signedOutToastShownRef.current) return;
    signedOutToastShownRef.current = true;
    toast("Signed out.");
    router.replace(
      hasExplicitNext
        ? `/login?next=${encodeURIComponent(nextPath)}`
        : "/login"
    );
  }, [deleted, signedOut, router, hasExplicitNext, nextPath]);

  const isCoolingDown = cooldownSeconds > 0;

  React.useEffect(() => {
    if (!isCoolingDown) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isCoolingDown]);

  const tabHref = React.useCallback(
    (targetMode: "login" | "signup") => {
      if (!hasExplicitNext) return `/${targetMode}`;
      return `/${targetMode}?next=${encodeURIComponent(nextPath)}`;
    },
    [hasExplicitNext, nextPath]
  );

  const updateEmail = (value: string) => {
    setHasEditedEmail(true);
    setEmailInput(value);
    try {
      window.sessionStorage.setItem(AUTH_EMAIL_STORAGE_KEY, value);
    } catch {
      // Ignore storage access errors.
    }
    if (hasSubmitted) {
      const nextErr = validateEmail(value);
      setFieldErrors((prev) => ({
        ...prev,
        email: nextErr ?? undefined,
      }));
    }
  };

  const updateFirstName = (value: string) => {
    setFirstName(value);
    if (hasSubmitted) {
      const nextErr = validateFirstName(value);
      setFieldErrors((prev) => ({
        ...prev,
        firstName: nextErr ?? undefined,
      }));
    }
  };

  const updatePassword = (value: string) => {
    setPassword(value);
    if (hasSubmitted) {
      const nextErr = validatePassword(value, mode);
      setFieldErrors((prev) => ({
        ...prev,
        password: nextErr ?? undefined,
      }));
    }
  };

  const focusFirstInvalid = (errors: FieldErrors) => {
    if (mode === "signup" && errors.firstName) {
      firstNameRef.current?.focus();
    } else if (errors.email) {
      emailRef.current?.focus();
    } else if (errors.password) {
      passwordRef.current?.focus();
    }
  };

  const notifyOffline = () => {
    if (!offlineToastShownRef.current) {
      offlineToastShownRef.current = true;
      toast("You're offline. We'll retry when you're back.");
    }
    setServerError({
      code: "OFFLINE",
      message: "You're offline. Check your connection and try again.",
    });
  };

  const handleGoogleSignIn = async () => {
    if (submitLockRef.current || isPending || googlePending) return;

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      notifyOffline();
      return;
    }

    submitLockRef.current = true;
    setServerError(null);
    setShowResend(false);
    setGooglePending(true);

    try {
      const supabase = createClient();
      const redirectUrl = new URL("/auth/callback", window.location.origin);
      if (hasExplicitNext) {
        redirectUrl.searchParams.set("next", nextPath);
      }

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: redirectUrl.toString(),
        },
      });

      if (error || !data?.url) {
        setServerError({
          code: "GOOGLE_FAILED",
          message: AUTH_MESSAGES.googleFailed,
        });
        submitLockRef.current = false;
        setGooglePending(false);
        return;
      }

      window.location.assign(data.url);
    } catch {
      setServerError({
        code: "GOOGLE_FAILED",
        message: AUTH_MESSAGES.googleFailed,
      });
      submitLockRef.current = false;
      setGooglePending(false);
    }
  };

  const handleResend = async () => {
    const targetEmail = email.trim() || initialEmail.trim();
    if (!targetEmail || cooldownSeconds > 0 || resendPending) return;

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      notifyOffline();
      return;
    }

    setResendPending(true);
    try {
      const res = await resendConfirmationAction({ email: targetEmail });
      if (!res.ok) {
        setServerError({
          code: res.error.code,
          message: res.error.message,
        });
        return;
      }

      toast("Sent. Check your inbox.");
      setCooldownSeconds(RESEND_COOLDOWN_SECONDS);
    } catch {
      setServerError({
        code: "SERVICE_UNAVAILABLE",
        message: AUTH_MESSAGES.serviceUnavailable,
      });
    } finally {
      setResendPending(false);
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitLockRef.current || isPending || googlePending) return;
    setHasSubmitted(true);

    const errors: FieldErrors = {};
    if (mode === "signup") {
      const firstNameErr = validateFirstName(firstName);
      if (firstNameErr) errors.firstName = firstNameErr;
    }

    const emailErr = validateEmail(email);
    if (emailErr) errors.email = emailErr;

    const passwordErr = validatePassword(password, mode);
    if (passwordErr) errors.password = passwordErr;

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      focusFirstInvalid(errors);
      return;
    }

    setFieldErrors({});

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      notifyOffline();
      return;
    }

    setServerError(null);
    setShowResend(false);
    submitLockRef.current = true;

    startTransition(async () => {
      try {
        if (mode === "login") {
          const res = await loginWithEmailAction({
            email,
            password,
            next: nextPath,
          });

          if (!res.ok) {
            if (res.error.fieldErrors) {
              const nextErrors: FieldErrors = {
                email: res.error.fieldErrors.email,
                password: res.error.fieldErrors.password,
              };
              setFieldErrors(nextErrors);
              focusFirstInvalid(nextErrors);
              return;
            }

            setServerError({
              code: res.error.code,
              message: res.error.message,
            });
            setShowResend(res.error.code === "EMAIL_NOT_CONFIRMED");
            if (
              res.error.code === "INVALID_CREDENTIALS" ||
              res.error.code === "SERVICE_UNAVAILABLE"
            ) {
              setPassword("");
            }
            return;
          }

          try {
            window.sessionStorage.removeItem(AUTH_EMAIL_STORAGE_KEY);
          } catch {
            // Ignore storage access errors.
          }
          router.replace(res.data.redirectTo);
          router.refresh();
          return;
        }

        const res = await signupWithEmailAction({
          firstName,
          email,
          password,
          next: hasExplicitNext ? nextPath : undefined,
        });

        if (!res.ok) {
          if (res.error.fieldErrors) {
            const nextErrors: FieldErrors = {
              firstName: res.error.fieldErrors.firstName,
              email: res.error.fieldErrors.email,
              password: res.error.fieldErrors.password,
            };
            setFieldErrors(nextErrors);
            focusFirstInvalid(nextErrors);
            return;
          }

          setServerError({
            code: res.error.code,
            message: res.error.message,
          });
          return;
        }

        try {
          window.sessionStorage.removeItem(AUTH_EMAIL_STORAGE_KEY);
        } catch {
          // Ignore storage access errors.
        }
        router.push(res.data.redirectTo);
      } catch {
        setServerError({
          code: "SERVICE_UNAVAILABLE",
          message: AUTH_MESSAGES.serviceUnavailable,
        });
        if (mode === "login") {
          setPassword("");
        }
      } finally {
        submitLockRef.current = false;
      }
    });
  };

  const canResend =
    showResend && Boolean(email.trim() || initialEmail.trim());

  const isBusy = isPending || googlePending;
  const inactiveMode = mode === "login" ? "signup" : "login";

  return (
    <Tabs
      value={mode}
      onValueChange={(nextValue) => {
        if (isBusy) return;
        if (
          (nextValue === "login" || nextValue === "signup") &&
          nextValue !== mode
        ) {
          router.push(tabHref(nextValue));
        }
      }}
    >
      <CardHeader className="gap-4">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="login" disabled={isBusy}>
            Log in
          </TabsTrigger>
          <TabsTrigger value="signup" disabled={isBusy}>
            Sign up
          </TabsTrigger>
        </TabsList>

        <RouteHeading className="text-display text-foreground">
          {mode === "login" ? "Log in to PrepFlow" : "Create your account"}
        </RouteHeading>
      </CardHeader>

      <TabsContent value={mode} className="mt-0">
        <CardContent className="flex flex-col gap-5">
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="w-full"
            disabled={isBusy}
            onClick={handleGoogleSignIn}
          >
            {googlePending ? (
              <>
                <Spinner />
                <span>Continuing with Google…</span>
              </>
            ) : (
              <>
                <GoogleIcon />
                <span>Continue with Google</span>
              </>
            )}
          </Button>

          <div className="relative flex items-center">
            <Separator className="flex-1" />
            <span className="px-3 text-sm text-muted-foreground">
              or with email
            </span>
            <Separator className="flex-1" />
          </div>

          <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
            <FieldGroup className="gap-4">
              {mode === "signup" ? (
                <Field data-invalid={Boolean(fieldErrors.firstName)}>
                  <FieldLabel htmlFor="firstName">First name</FieldLabel>
                  <Input
                    ref={firstNameRef}
                    id="firstName"
                    name="firstName"
                    type="text"
                    autoComplete="given-name"
                    value={firstName}
                    onChange={(e) => updateFirstName(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.firstName)}
                    aria-describedby={
                      fieldErrors.firstName ? "firstName-error" : undefined
                    }
                  />
                  {fieldErrors.firstName ? (
                    <FieldError id="firstName-error">
                      <span className="inline-flex items-center gap-1.5">
                        <AlertCircle
                          className="size-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{fieldErrors.firstName}</span>
                      </span>
                    </FieldError>
                  ) : null}
                </Field>
              ) : null}

              <Field data-invalid={Boolean(fieldErrors.email)}>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <Input
                  ref={emailRef}
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => updateEmail(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? "email-error" : undefined}
                />
                {fieldErrors.email ? (
                  <FieldError id="email-error">
                    <span className="inline-flex items-center gap-1.5">
                      <AlertCircle
                        className="size-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{fieldErrors.email}</span>
                    </span>
                  </FieldError>
                ) : null}
              </Field>

              <Field data-invalid={Boolean(fieldErrors.password)}>
                <FieldLabel htmlFor="password">Password</FieldLabel>
                <div className="relative">
                  <Input
                    ref={passwordRef}
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    value={password}
                    onChange={(e) => updatePassword(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={
                      [
                        mode === "signup" ? "password-policy" : null,
                        fieldErrors.password ? "password-error" : null,
                      ]
                        .filter(Boolean)
                        .join(" ") || undefined
                    }
                    className="pr-11"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute top-0 right-0 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" aria-hidden="true" />
                    ) : (
                      <Eye className="size-4" aria-hidden="true" />
                    )}
                  </Button>
                </div>
                {mode === "signup" ? (
                  <FieldDescription id="password-policy">
                    At least 6 characters.
                  </FieldDescription>
                ) : null}
                {fieldErrors.password ? (
                  <FieldError id="password-error">
                    <span className="inline-flex items-center gap-1.5">
                      <AlertCircle
                        className="size-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{fieldErrors.password}</span>
                    </span>
                  </FieldError>
                ) : null}
              </Field>
            </FieldGroup>

            {serverError ? (
              <div className="flex flex-col gap-2">
                <Alert
                  variant="destructive"
                  className="border-destructive/30 bg-destructive-surface"
                >
                  <AlertCircle className="size-4" aria-hidden="true" />
                  <AlertDescription className="text-destructive">
                    {serverError.message}
                  </AlertDescription>
                </Alert>

                {canResend ? (
                  <div className="flex flex-col gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="default"
                      disabled={resendPending || cooldownSeconds > 0}
                      onClick={handleResend}
                      className="w-fit"
                    >
                      {resendPending ? (
                        <>
                          <Spinner />
                          <span>Sending…</span>
                        </>
                      ) : cooldownSeconds > 0 ? (
                        `Resend link (${cooldownSeconds}s)`
                      ) : (
                        "Resend link"
                      )}
                    </Button>
                    {cooldownSeconds > 0 ? (
                      <p className="text-[13px] text-muted-foreground">
                        Available again in {cooldownSeconds}s.
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            <Button
              type="submit"
              variant="default"
              size="lg"
              className="w-full"
              disabled={isBusy}
            >
              {isPending ? (
                <>
                  <Spinner />
                  <span>
                    {mode === "login" ? "Logging in…" : "Creating account…"}
                  </span>
                </>
              ) : mode === "login" ? (
                "Log in"
              ) : (
                "Create account"
              )}
            </Button>
          </form>
        </CardContent>
      </TabsContent>
      <TabsContent value={inactiveMode} hidden />
    </Tabs>
  );
}
