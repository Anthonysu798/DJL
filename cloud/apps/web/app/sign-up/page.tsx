"use client";
import { ArrowRight, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import type { CommerceDesktopBridge } from "@djl/contracts/cloud";

import {
  AuthFrame,
  AuthField,
  PasswordInput,
  ProviderIcon,
  validateAuthForm,
  type AuthFieldErrors,
} from "@/components/AuthFrame";

import { authClient } from "@/lib/auth-client";
import { APPLE_SIGN_IN_ENABLED, GOOGLE_SIGN_IN_ENABLED } from "@/lib/config";
import { useLocale } from "@/lib/locale-context";
import { safeNext } from "@/lib/safeNext";

function SignUpForm() {
  const { d } = useLocale();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [embedded, setEmbedded] = useState<boolean | null>(null);
  useEffect(
    () =>
      setEmbedded(
        (window as Window & { djlCommerce?: CommerceDesktopBridge }).djlCommerce?.kind ===
          "desktop",
      ),
    [],
  );

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found = validateAuthForm(event.currentTarget, d);
    setFieldErrors(found);
    setError(null);
    if (Object.keys(found).length) {
      event.currentTarget.querySelector<HTMLInputElement>(`#${Object.keys(found)[0]}`)?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    const result = await authClient.signUp.email({ name, email, password });
    setBusy(false);
    if (result.error) {
      setError(result.error.message ?? d.error);
      return;
    }
    router.push(`/verify?email=${encodeURIComponent(email)}&next=${encodeURIComponent(next)}`);
  };

  const social = async (provider: "google" | "apple") => {
    if (
      (window as Window & { djlCommerce?: CommerceDesktopBridge }).djlCommerce?.kind === "desktop"
    )
      return;
    setBusy(true);
    setError(null);
    try {
      const result = await authClient.signIn.social({
        provider,
        callbackURL: `${window.location.origin}${next}`,
      });
      if (result.error) setError(result.error.message ?? d.error);
    } catch {
      setError(d.error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame
      footer={
        <>
          {d.haveAccount}{" "}
          <Link className="auth-link" href={`/sign-in?next=${encodeURIComponent(next)}`}>
            {d.signIn}
          </Link>
        </>
      }
    >
      <h1 className="text-[32px] leading-[1.15] font-semibold tracking-[-0.03em]">
        {d.auth.signUpTitle}
      </h1>
      <p className="mt-2.5 mb-8 text-[15px] leading-6 text-muted-foreground">{d.auth.signUpBody}</p>
      <form noValidate onSubmit={submit} className="space-y-5">
        <AuthField id="name" label={d.name} error={fieldErrors.name}>
          <input
            id="name"
            className="input"
            autoComplete="name"
            required
            aria-invalid={!!fieldErrors.name}
            aria-describedby={fieldErrors.name ? "name-error" : undefined}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setFieldErrors((errors) => ({ ...errors, name: undefined }));
              setError(null);
            }}
          />
        </AuthField>
        <AuthField id="email" label={d.email} error={fieldErrors.email}>
          <input
            id="email"
            className="input"
            type="email"
            autoComplete="email"
            required
            placeholder=""
            aria-invalid={!!fieldErrors.email}
            aria-describedby={fieldErrors.email ? "email-error" : undefined}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setFieldErrors((errors) => ({ ...errors, email: undefined }));
              setError(null);
            }}
          />
        </AuthField>
        <AuthField id="password" label={d.password} error={fieldErrors.password}>
          <PasswordInput
            id="password"
            className="input"
            type="password"
            autoComplete="new-password"
            minLength={10}
            required
            placeholder=""
            aria-invalid={!!fieldErrors.password}
            aria-describedby={fieldErrors.password ? "password-error" : "password-hint"}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setFieldErrors((errors) => ({ ...errors, password: undefined }));
              setError(null);
            }}
          />
        </AuthField>
        <p id="password-hint" className="-mt-3 text-[13px] text-muted-foreground">
          {d.auth.passwordHint}
        </p>
        {error ? (
          <p role="alert" className="rounded-xl bg-danger-bg px-3.5 py-2.5 text-sm text-danger-fg">
            {error}
          </p>
        ) : null}
        <button className="btn w-full" disabled={busy} type="submit">
          {busy ? (
            <>
              <LoaderCircle className="size-4 animate-spin" aria-hidden />
              {d.loading}
            </>
          ) : (
            <>
              {d.signUp}
              <ArrowRight className="auth-arrow size-4" aria-hidden />
            </>
          )}
        </button>
        <p className="text-xs leading-5 text-muted-foreground">{d.agree}</p>
      </form>
      {embedded ? (
        <p className="mt-6 text-sm leading-6 text-muted-foreground">
          当前独立商城窗口仅支持邮箱和密码注册，暂不支持 Google / Apple；不会打开外部授权页面。
        </p>
      ) : null}
      {embedded === false && (GOOGLE_SIGN_IN_ENABLED || APPLE_SIGN_IN_ENABLED) ? (
        <div>
          <div className="auth-divider my-6">{d.auth.or}</div>
          <div className="flex gap-3">
            {GOOGLE_SIGN_IN_ENABLED ? (
              <button
                className="btn-secondary flex-1"
                type="button"
                disabled={busy}
                aria-label={d.auth.continueGoogle}
                onClick={() => void social("google")}
              >
                <ProviderIcon provider="google" />
                {d.google}
              </button>
            ) : null}
            {APPLE_SIGN_IN_ENABLED ? (
              <button
                className="btn-secondary flex-1"
                type="button"
                disabled={busy}
                aria-label={d.auth.continueApple}
                onClick={() => void social("apple")}
              >
                <ProviderIcon provider="apple" />
                {d.apple}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </AuthFrame>
  );
}

export default function SignUpPage() {
  return (
    <Suspense>
      <SignUpForm />
    </Suspense>
  );
}
