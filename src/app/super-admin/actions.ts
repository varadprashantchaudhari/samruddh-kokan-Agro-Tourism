"use server";

import { redirect } from "next/navigation";
import {
  checkSuperAdminPassword,
  createSuperAdminSession,
  destroySuperAdminSession,
  requestSuperAdminOtp,
  verifySuperAdminOtpAndReset,
} from "@/lib/auth";

export async function superAdminLogin(_prev: { error?: string }, form: FormData) {
  const pw = String(form.get("password") ?? "").trim();
  if (!(await checkSuperAdminPassword(pw))) {
    return { error: "Wrong Super Admin password" };
  }
  await createSuperAdminSession();
  redirect("/super-admin");
}

export async function superAdminLogout() {
  await destroySuperAdminSession();
  redirect("/super-admin/login");
}

export type SuperResetOtpState = { ok?: boolean; step?: "otp"; email?: string; error?: string; message?: string };

export async function sendSuperAdminResetOtp(_prev: SuperResetOtpState): Promise<SuperResetOtpState> {
  const res = await requestSuperAdminOtp();
  if (!res.ok) return { error: res.error };
  return { ok: true, step: "otp", email: res.email, message: `OTP sent to ${res.email}` };
}

export async function resetSuperAdminPassword(_prev: SuperResetOtpState, form: FormData): Promise<SuperResetOtpState> {
  const otp = String(form.get("otp") ?? "").trim();
  const password = String(form.get("password") ?? "").trim();
  const confirm = String(form.get("confirmPassword") ?? "").trim();
  if (password !== confirm) {
    return { step: "otp", error: "Passwords do not match" };
  }
  const res = await verifySuperAdminOtpAndReset(otp, password);
  if (!res.ok) return { step: "otp", error: res.error };
  return { ok: true, message: "Super Admin password updated. You can now log in." };
}
