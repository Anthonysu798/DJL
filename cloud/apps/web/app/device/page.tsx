"use client";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  CircleAlert,
  LoaderCircle,
  LockKeyhole,
  Monitor,
  RotateCcw,
  X,
} from "lucide-react";
import { DJL_NATIVE_OPEN_URI } from "@djl/contracts/cloud";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";

import { AuthFrame } from "@/components/AuthFrame";
import { AuthGate } from "@/components/AuthGate";
import CodeSlots from "@/components/CodeSlots";
import { DjlLogo } from "@/components/DjlLogo";
import { AUTH_URL } from "@/lib/config";
import { useLocale } from "@/lib/locale-context";

type Phase = "unverified" | "claiming" | "ready" | "working" | "approved" | "denied" | "error";

/** Decorative: DJL linked to the device. The heading and status carry the real state. */
function DeviceLink({ phase }: { phase: Phase }) {
  const busy = phase === "claiming" || phase === "working";
  const StatusIcon = busy
    ? LoaderCircle
    : phase === "error"
      ? CircleAlert
      : phase === "denied"
        ? X
        : null;
  return (
    <div className="device-link mb-7" data-phase={phase} aria-hidden="true">
      <DjlLogo className="size-7 dark:brightness-0 dark:invert" />
      <span className="device-link-thread" />
      <Monitor className="size-5" strokeWidth={1.6} />
      {StatusIcon && <StatusIcon className={`size-3.5 ${busy ? "animate-spin" : ""}`} />}
    </div>
  );
}

function DeviceApproval() {
  const { d } = useLocale();
  const copy = d.connectionUi;
  const params = useSearchParams();
  const initial = params.get("user_code") ?? "";
  const [userCode, setUserCode] = useState(initial);
  const [phase, setPhase] = useState<Phase>(initial ? "claiming" : "unverified");
  const [error, setError] = useState<string | null>(null);
  const operation = useRef(0);
  const deciding = useRef(false);

  const claim = useCallback(
    async (code: string) => {
      const current = ++operation.current;
      setError(null);
      setPhase("claiming");
      try {
        const res = await fetch(`${AUTH_URL}/device?user_code=${encodeURIComponent(code)}`, {
          credentials: "include",
        });
        if (!res.ok) throw new Error("claim_failed");
        if (current === operation.current) setPhase("ready");
      } catch {
        if (current === operation.current) {
          setPhase("error");
          setError(copy.verifyError);
        }
      }
    },
    [copy.verifyError],
  );

  useEffect(() => {
    if (initial) void claim(initial);
    return () => {
      // This is a request counter, not a DOM ref: invalidate the latest in-flight claim.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      operation.current++;
    };
  }, [initial, claim]);

  const decide = async (action: "approve" | "deny") => {
    if (phase !== "ready" || deciding.current) return;
    deciding.current = true;
    setError(null);
    setPhase("working");
    try {
      const res = await fetch(`${AUTH_URL}/device/${action}`, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userCode }),
      });
      if (!res.ok) throw new Error("decision_failed");
      setPhase(action === "approve" ? "approved" : "denied");
    } catch {
      setPhase("error");
      setError(copy.decisionError);
    } finally {
      deciding.current = false;
    }
  };
  const finished = phase === "approved" || phase === "denied";
  const busy = phase === "claiming" || phase === "working";
  const title =
    phase === "approved" ? copy.connected : phase === "denied" ? copy.denied : d.deviceTitle;
  return (
    <>
      <DeviceLink phase={phase} />
      <h1 className="text-[32px] leading-[1.15] font-semibold tracking-[-0.03em] text-balance">
        {title}
      </h1>
      {finished ? (
        <>
          <p className="mt-3 text-[15px] leading-6 text-muted-foreground" role="status">
            {phase === "approved" ? copy.deviceDone : d.deviceDenied}
          </p>
          <div className="mt-8 grid gap-3">
            <a className="btn w-full" href={DJL_NATIVE_OPEN_URI}>
              {copy.open}
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </a>
            <p className="text-center text-[13px] text-muted-foreground">{copy.returnHint}</p>
          </div>
        </>
      ) : (
        <>
          <p className="mt-2.5 mb-8 text-[15px] leading-6 text-muted-foreground">
            {copy.checkCode}
          </p>
          <form
            className="space-y-5"
            onSubmit={(event) => {
              event.preventDefault();
              if (phase === "unverified") void claim(userCode);
              else void decide("approve");
            }}
          >
            <div>
              <label className="label" htmlFor="user_code">
                {d.deviceCode}
              </label>
              <CodeSlots
                id="user_code"
                length={8}
                value={userCode}
                invalid={Boolean(error)}
                ariaDescribedBy={error ? "connection-error" : undefined}
                disabled={phase === "working"}
                onChange={(code) => {
                  operation.current++;
                  setUserCode(code);
                  setPhase("unverified");
                  setError(null);
                }}
              />
            </div>
            {error && (
              <div
                className="rounded-xl bg-danger-bg px-3.5 py-3 text-[13px] leading-6 text-danger-fg"
                id="connection-error"
              >
                <p role="alert">{error}</p>
                <button
                  type="button"
                  className="mt-1 inline-flex items-center gap-1.5 rounded font-semibold underline underline-offset-3"
                  onClick={() => void claim(userCode)}
                >
                  <RotateCcw className="size-3" aria-hidden="true" />
                  {copy.retry}
                </button>
              </div>
            )}
            <div className="grid gap-2 pt-1">
              <button
                className="btn w-full"
                type="submit"
                aria-label={phase === "unverified" ? d.continue : copy.approve}
                disabled={userCode.length !== 8 || busy || phase === "error"}
              >
                {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
                {phase === "claiming"
                  ? copy.checking
                  : phase === "working"
                    ? copy.approving
                    : phase === "unverified"
                      ? d.continue
                      : copy.approve}
                {!busy && <ArrowRight className="auth-arrow size-4" aria-hidden="true" />}
              </button>
              <button
                className="auth-text-button mx-auto"
                type="button"
                disabled={phase !== "ready"}
                onClick={() => void decide("deny")}
              >
                {copy.deny}
              </button>
            </div>
          </form>
        </>
      )}
    </>
  );
}

function AuthGateWithCode() {
  const { d } = useLocale();
  const params = useSearchParams();
  const code = params.get("user_code");
  return (
    <AuthFrame
      footer={
        <>
          <LockKeyhole className="mr-1.5 inline size-3.5 align-[-2px]" aria-hidden="true" />
          {d.connectionUi.footer}{" "}
          <a className="auth-link ml-1" href="mailto:support@slcor.com">
            {d.connectionUi.help}
          </a>
        </>
      }
    >
      <AuthGate next={code ? `/device?user_code=${encodeURIComponent(code)}` : "/device"}>
        <DeviceApproval />
      </AuthGate>
    </AuthFrame>
  );
}
export default function DevicePage() {
  return (
    <Suspense>
      <AuthGateWithCode />
    </Suspense>
  );
}
