"use client";
import { Eye, EyeOff, AlertCircle } from "lucide-react";
import Link from "next/link";
import { AiNotice } from "./AiNotice";
import { useEffect, useState, type InputHTMLAttributes, type ReactNode } from "react";
import type { CommerceDesktopBridge } from "@djl/contracts/cloud";

import { AgentField } from "@/components/AgentField";
import { DjlLogo } from "@/components/DjlLogo";
import { ThemeToggle } from "@/components/theme";
import type { Dict } from "@/lib/i18n";
import { useLocale } from "@/lib/locale-context";

export function AuthFrame({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  const { d } = useLocale();
  const [embedded, setEmbedded] = useState<boolean | null>(null);
  useEffect(() => {
    setEmbedded(
      (window as Window & { djlCommerce?: CommerceDesktopBridge }).djlCommerce?.kind === "desktop",
    );
  }, []);
  const brandClass =
    "flex items-center gap-2.5 rounded-lg text-[17px] font-semibold tracking-[-0.02em]";
  const brand = (
    <>
      <DjlLogo className="size-9 dark:brightness-0 dark:invert" /> DJL Cloud
    </>
  );
  return (
    <main className="auth-frame relative min-h-dvh w-full lg:grid lg:grid-cols-[minmax(0,1fr)_clamp(440px,38vw,560px)]">
      {/* The agent field runs edge to edge; the form panel overlaps its right edge. */}
      <aside
        className="auth-visual relative h-[240px] overflow-hidden sm:h-[300px] lg:fixed lg:inset-y-0 lg:left-0 lg:right-[calc(clamp(440px,38vw,560px)-24px)] lg:h-dvh"
        aria-label={d.auth.previewLabel}
      >
        <AgentField className="absolute inset-0 size-full" />
        <div className="auth-grain" aria-hidden="true" />
        <div className="auth-scrim" aria-hidden="true" />
        <div className="absolute top-5 left-5 sm:top-7 sm:left-8 lg:top-9 lg:left-10">
          {embedded === null ? (
            <span className={brandClass}>{brand}</span>
          ) : (
            <Link href={embedded ? "/shop" : "/chat"} className={brandClass}>
              {brand}
            </Link>
          )}
        </div>
        <div className="absolute right-16 bottom-12 left-10 hidden lg:block">
          <h2 className="max-w-[22ch] text-[clamp(1.75rem,2.6vw,2.6rem)] leading-[1.1] font-medium tracking-[-0.035em] text-balance">
            {d.auth.previewTitle}
          </h2>
          <p className="auth-visual-body mt-4 max-w-[44ch] text-[15px] leading-6 text-pretty">
            {d.auth.previewBody}
          </p>
        </div>
      </aside>
      <section className="auth-panel relative z-[1] -mt-6 flex min-h-[calc(100dvh-216px)] flex-col rounded-t-[24px] px-6 sm:-mt-8 sm:px-12 lg:col-start-2 lg:mt-0 lg:min-h-dvh lg:rounded-none">
        <div className="absolute top-5 right-5 z-10 sm:top-7 sm:right-8 lg:top-8 lg:right-10">
          <ThemeToggle />
        </div>
        <div className="auth-form-content auth-rise mx-auto flex w-full max-w-[380px] flex-1 flex-col pt-14 pb-10 lg:justify-center lg:py-20">
          {children}
          <p className="mt-8 text-center text-[13px] text-muted-foreground">{footer}</p>
        </div>
        {embedded === false ? (
          <footer className="mx-auto max-w-md pb-6">
            <AiNotice />
          </footer>
        ) : null}
      </section>
    </main>
  );
}

export function PasswordInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const { d } = useLocale();
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={visible ? "text" : "password"} className="input pr-12" />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? d.auth.hidePassword : d.auth.showPassword}
        className="auth-eye absolute top-0 right-0 flex h-full w-12 items-center justify-center"
      >
        {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

export function ProviderIcon({ provider }: { provider: "google" | "apple" }) {
  return provider === "google" ? (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.51h3.24c1.9-1.75 2.98-4.33 2.98-7.36Z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.7 0 4.96-.9 6.61-2.42l-3.24-2.51c-.9.6-2.04.97-3.37.97-2.6 0-4.81-1.76-5.6-4.12H3.05v2.59A10 10 0 0 0 12 22Z"
      />
      <path
        fill="#FBBC05"
        d="M6.4 13.92a6 6 0 0 1 0-3.84V7.49H3.05a10 10 0 0 0 0 9.02l3.35-2.59Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.96c1.47 0 2.79.5 3.83 1.5l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.95 5.49l3.35 2.59A5.99 5.99 0 0 1 12 5.96Z"
      />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className="size-5 fill-current" aria-hidden="true">
      <path d="M17.1 12.3c0-2 1.6-3 1.7-3.1-1-1.5-2.6-1.7-3.2-1.7-1.4-.2-2.7.8-3.4.8-.7 0-1.8-.8-3-.8-1.5 0-2.9.9-3.6 2.2-1.5 2.6-.4 6.5 1.1 8.6.7 1 1.5 2.1 2.6 2.1 1.1 0 1.4-.7 2.7-.7s1.6.7 2.8.7c1.2 0 1.9-1 2.6-2 .8-1.2 1.2-2.4 1.2-2.5-.1 0-2.5-1-2.5-3.6ZM14.9 6.1c.6-.8 1.1-1.9 1-3.1-1 .1-2.1.7-2.8 1.5-.6.7-1.1 1.8-1 2.9 1.1.1 2.2-.5 2.8-1.3Z" />
    </svg>
  );
}

export type AuthFieldErrors = Record<string, string | undefined>;

export function validateAuthForm(form: HTMLFormElement, d: Dict): AuthFieldErrors {
  const errors: AuthFieldErrors = {};
  for (const input of form.querySelectorAll<HTMLInputElement>("input[required]")) {
    if (!input.value || (input.id !== "password" && !input.value.trim())) {
      errors[input.id] =
        input.id === "email"
          ? d.auth.emailRequired
          : input.id === "name"
            ? d.auth.nameRequired
            : d.auth.passwordRequired;
    } else if (input.type === "email" && input.validity.typeMismatch) {
      errors[input.id] = d.auth.emailInvalid;
    } else if (input.minLength > 0 && input.value.length < input.minLength) {
      errors[input.id] = d.auth.passwordHint;
    }
  }
  return errors;
}

export function AuthField({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error: string | undefined;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      {children}
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-2 flex items-start gap-1.5 text-[13px] leading-5 text-danger-fg"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {error}
        </p>
      ) : null}
    </div>
  );
}
