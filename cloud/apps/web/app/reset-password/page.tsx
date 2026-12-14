"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import {
  AuthField,
  AuthFrame,
  PasswordInput,
  validateAuthForm,
  type AuthFieldErrors,
} from "@/components/AuthFrame";
import { authClient } from "@/lib/auth-client";
import { useLocale } from "@/lib/locale-context";
import { safeNext } from "@/lib/safeNext";

function ResetForm() {
  const { d } = useLocale();
  const params = useSearchParams();
  const token = params.get("token");
  const next = safeNext(params.get("next"), "");
  const recoveryQuery = next ? `?${new URLSearchParams({ next })}` : "";
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<AuthFieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const invalid = !token || params.has("error");
  return (
    <AuthFrame
      footer={
        <Link
          href={`${invalid ? "/forgot-password" : "/sign-in"}${recoveryQuery}`}
          className="auth-link"
        >
          {invalid ? d.auth.forgot : d.signIn}
        </Link>
      }
    >
      <h1 className="text-[32px] leading-[1.15] font-semibold tracking-[-0.03em]">
        {d.auth.resetTitle}
      </h1>
      <p className="mt-2.5 mb-8 text-[15px] leading-6 text-muted-foreground">{d.auth.resetBody}</p>
      {invalid ? (
        <p role="alert" className="text-sm text-danger-fg">
          {d.auth.resetInvalid}
        </p>
      ) : done ? (
        <p role="status" className="text-sm leading-6">
          {d.auth.resetDone}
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
              const result = await authClient.resetPassword({
                token: token!,
                newPassword: password,
              });
              if (result.error) setError(result.error.message ?? d.error);
              else setDone(true);
            } catch {
              setError(d.error);
            } finally {
              setBusy(false);
            }
          }}
        >
          <AuthField id="password" label={d.password} error={errors.password}>
            <PasswordInput
              id="password"
              required
              minLength={10}
              maxLength={256}
              autoComplete="new-password"
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? "password-error" : undefined}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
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
            {busy ? d.loading : d.auth.resetAction}
          </button>
        </form>
      )}
    </AuthFrame>
  );
}
export default function ResetPassword() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
