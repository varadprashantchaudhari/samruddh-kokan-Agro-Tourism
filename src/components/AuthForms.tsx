"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  login,
  register,
  resetCustomerPassword,
  sendCustomerResetOtp,
  type CustomerResetState,
  type FormState,
} from "@/app/actions";
import type { Dict } from "@/lib/i18n";

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-md rounded-2xl bg-card p-8 shadow-sm ring-1 ring-line">
      <h1 className="text-3xl text-palm-dark">{title}</h1>
      {children}
    </div>
  );
}

function F({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-soft">{hint}</span>}
    </label>
  );
}

export function LoginForm({ t, next }: { t: Dict["auth"]; next: string }) {
  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [state, action, pending] = useActionState<FormState, FormData>(login, {});
  const [otpReqState, otpReqAction, otpReqPending] = useActionState<CustomerResetState, FormData>(
    sendCustomerResetOtp,
    {},
  );
  const [resetState, resetAction, resetPending] = useActionState<CustomerResetState, FormData>(
    resetCustomerPassword,
    {},
  );

  if (mode === "forgot") {
    const customerId = resetState.customerId ?? otpReqState.customerId;
    const otpSent = (otpReqState.step === "otp" || resetState.step === "otp") && Boolean(customerId);
    const done = Boolean(resetState.ok && !resetState.step);

    return (
      <Shell title="Reset Password">
        <div className="mt-6 space-y-4">
          {done ? (
            <div className="space-y-4">
              <p className="rounded-lg bg-green-50 p-3 text-sm text-green-900">{resetState.message}</p>
              <button type="button" onClick={() => setMode("login")} className="btn btn-primary w-full">
                Back to {t.login}
              </button>
            </div>
          ) : !otpSent ? (
            <form action={otpReqAction} className="space-y-4">
              <F label="Registered Mobile or Email" hint="OTP will be sent to your registered email address">
                <input name="identifier" required placeholder="98xxxxxxxx or you@example.com" autoFocus />
              </F>
              {otpReqState.error && (
                <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
                  {otpReqState.error}
                </p>
              )}
              <button className="btn btn-primary w-full" disabled={otpReqPending}>
                {otpReqPending ? "Sending OTP…" : "Send OTP to Email"}
              </button>
            </form>
          ) : (
            <form action={resetAction} className="space-y-4">
              <input type="hidden" name="customerId" value={customerId} />
              {otpReqState.message && (
                <p className="rounded-lg bg-green-50 p-3 text-sm text-green-900">{otpReqState.message}</p>
              )}
              <F label="6-digit OTP">
                <input name="otp" inputMode="numeric" pattern="\d{6}" maxLength={6} placeholder="123456" required autoFocus />
              </F>
              <F label="New Password" hint={t.passwordHint}>
                <input name="password" type="password" minLength={6} required autoComplete="new-password" />
              </F>
              <F label="Confirm Password">
                <input name="confirmPassword" type="password" minLength={6} required autoComplete="new-password" />
              </F>
              {resetState.error && (
                <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
                  {resetState.error}
                </p>
              )}
              <button className="btn btn-primary w-full" disabled={resetPending}>
                {resetPending ? "Updating…" : "Verify OTP & Reset Password"}
              </button>
            </form>
          )}
          <button
            type="button"
            onClick={() => setMode("login")}
            className="w-full text-center text-sm font-semibold text-palm hover:underline"
          >
            ← Back to {t.login}
          </button>
        </div>
      </Shell>
    );
  }

  return (
    <Shell title={t.loginTitle}>
      <form action={action} className="mt-6 space-y-4">
        <input type="hidden" name="next" value={next} />
        <F label={t.phone}>
          <input name="phone" type="tel" inputMode="tel" autoComplete="tel" required placeholder="98xxxxxxxx" />
        </F>
        <F label={t.password}>
          <input name="password" type="password" autoComplete="current-password" required />
        </F>
        {state.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{state.error}</p>}
        <button className="btn btn-primary w-full" disabled={pending}>
          {pending ? "…" : t.login}
        </button>
        <button
          type="button"
          onClick={() => setMode("forgot")}
          className="w-full text-center text-sm font-semibold text-palm hover:underline"
        >
          Forgot password? Reset via Email OTP
        </button>
      </form>
      <p className="mt-6 text-center text-ink-soft">
        {t.noAccount}{" "}
        <Link href={`/register?next=${encodeURIComponent(next)}`} className="font-semibold text-laterite hover:underline">
          {t.register}
        </Link>
      </p>
    </Shell>
  );
}

export function RegisterForm({ t, next }: { t: Dict["auth"]; next: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(register, {});
  return (
    <Shell title={t.registerTitle}>
      <form action={action} className="mt-6 space-y-4">
        <input type="hidden" name="next" value={next} />
        <F label={t.name}>
          <input name="name" required maxLength={100} autoComplete="name" />
        </F>
        <F label={t.phone}>
          <input name="phone" type="tel" inputMode="tel" autoComplete="tel" required placeholder="98xxxxxxxx" />
        </F>
        <F label={t.email} hint="Used for booking confirmations & password reset OTP">
          <input name="email" type="email" autoComplete="email" placeholder="you@example.com" />
        </F>
        <F label={t.password} hint={t.passwordHint}>
          <input name="password" type="password" autoComplete="new-password" required minLength={6} />
        </F>
        {state.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{state.error}</p>}
        <button className="btn btn-primary w-full" disabled={pending}>
          {pending ? "…" : t.register}
        </button>
      </form>
      <p className="mt-6 text-center text-ink-soft">
        {t.haveAccount}{" "}
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-laterite hover:underline">
          {t.login}
        </Link>
      </p>
    </Shell>
  );
}
