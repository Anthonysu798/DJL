"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import {
  AuthField,
  AuthFrame,
  validateAuthForm,
  type AuthFieldErrors,
} from "@/components/AuthFrame";
import { authClient } from "@/lib/auth-client";
import { useLocale } from "@/lib/locale-context";
import { safeNext } from "@/lib/safeNext";

function ForgotPasswordForm() {
  const next = safeNext(useSearchParams().get("next"), "");
  const recoveryQuery = next ? `?${new URLSearchParams({ next })}` : "";
  const { d } = useLocale();
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<AuthFieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <AuthFrame
      footer={
        <Link href={`/sign-in${recoveryQuery}`} className="auth-link">
          {d.signIn}
        </Link>
      }
    >
      <h1 className="text-[32px] leading-[1.15] font-semibold tracking-[-0.03em]">
        {d.auth.forgotTitle}
      </h1>
      <p className="mt-2.5 mb-8 text-[15px] leading-6 text-muted-foreground">{d.auth.forgotBody}</p>
      {sent ? (
        <p role="status" className="text-sm leading-6">
          {d.auth.resetSent}
        </p>
      ) : (
        <form
          noValidate
          className="space-y-5"
          onSubmit={async (event) => {
            event.preventDefault();
            const found = validateAuthForm(event.currentTarget, d);
            setErrors(found);
            if (Object.keys(found).length) {
              event.currentTarget.querySelector<HTMLInputElement>("input")?.focus();
              return;
            }
            setBusy(true);
            setError(null);
            try {
              const result = await authClient.requestPasswordReset({
                email: email.trim(),
                redirectTo: `${window.location.origin}/reset-password${recoveryQuery}`,
              });
              if (result.error) setError(result.error.message ?? d.error);
              else setSent(true);
            } catch {
              setError(d.error);
            } finally {
              setBusy(false);
            }
          }}
        >
          <AuthField id="email" label={d.email} error={errors.email}>
            <input
              id="email"
              className="input"
              type="email"
              autoComplete="email"
              required
              value={email}
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? "email-error" : undefined}
              onChange={(event) => {
                setEmail(event.target.value);
                setErrors({});
              }}
            />
          </AuthField>
          {error && (
            <p role="alert" className="text-sm text-danger-fg">
              {error}
            </p>
          )}
          <button className="btn w-full" disabled={busy}>
            {busy ? d.loading : d.auth.sendReset}
          </button>
        </form>
      )}
    </AuthFrame>
  );
}

export default function ForgotPassword() {
  return (
    <Suspense>
      <ForgotPasswordForm />
    </Suspense>
  );
}
