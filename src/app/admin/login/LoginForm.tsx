"use client";

import { useActionState, useState } from "react";
import { login, resetAdminPassword, sendAdminResetOtp, type ResetOtpState } from "../actions";

export function LoginForm({ adminEmail }: { adminEmail: string }) {
  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [loginState, loginAction, loginPending] = useActionState<{ error?: string }, FormData>(login, {});
  const [otpReqState, otpReqAction, otpReqPending] = useActionState<ResetOtpState, FormData>(sendAdminResetOtp, {});
  const [resetState, resetAction, resetPending] = useActionState<ResetOtpState, FormData>(resetAdminPassword, {});

  if (mode === "forgot") {
    const otpSent = otpReqState.step === "otp" || resetState.step === "otp";
    const done = Boolean(resetState.ok && !resetState.step);

    return (
      <div className="mt-6 space-y-4">
        {done ? (
          <div className="space-y-4">
            <p className="rounded-lg bg-green-50 p-3 text-sm text-green-900">{resetState.message}</p>
            <button type="button" onClick={() => setMode("login")} className="btn btn-primary w-full">
              Back to Login
            </button>
          </div>
        ) : (
          <>
            <div className="rounded-xl bg-sand/70 p-3 text-sm text-ink-soft">
              OTP will be sent to <b className="text-palm-dark">{adminEmail}</b>
            </div>

            {!otpSent ? (
              <form action={otpReqAction} className="space-y-3">
                {otpReqState.error && <p className="text-sm text-red-700">{otpReqState.error}</p>}
                <button className="btn btn-primary w-full" disabled={otpReqPending}>
                  {otpReqPending ? "Sending OTP…" : "Send OTP to Email"}
                </button>
              </form>
            ) : (
              <form action={resetAction} className="space-y-3">
                {otpReqState.message && (
                  <p className="rounded-lg bg-green-50 p-2.5 text-sm text-green-900">{otpReqState.message}</p>
                )}
                <label className="block">
                  <span className="mb-1 block text-sm font-semibold">6-digit OTP</span>
                  <input
                    name="otp"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    placeholder="123456"
                    required
                    autoFocus
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-semibold">New Password</span>
                  <input name="password" type="password" minLength={6} required autoComplete="new-password" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-semibold">Confirm Password</span>
                  <input name="confirmPassword" type="password" minLength={6} required autoComplete="new-password" />
                </label>
                {resetState.error && <p className="text-sm text-red-700">{resetState.error}</p>}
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
              ← Back to Login
            </button>
          </>
        )}
      </div>
    );
  }

  return (
    <form action={loginAction} className="mt-6 space-y-4">
      <label className="block">
        <span className="mb-1.5 block font-semibold">Password / पासवर्ड</span>
        <input name="password" type="password" required autoComplete="current-password" autoFocus />
      </label>
      {loginState.error && <p className="text-sm text-red-700">{loginState.error}</p>}
      <button className="btn btn-primary w-full" disabled={loginPending}>
        {loginPending ? "…" : "Login"}
      </button>
      <button
        type="button"
        onClick={() => setMode("forgot")}
        className="w-full text-center text-sm font-semibold text-palm hover:underline"
      >
        Forgot password? Reset via Email OTP
      </button>
    </form>
  );
}
