import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { getDb } from "./db";
import { sendMail, smtpEnabled } from "./mailer";

const COOKIE = "admin_session";
const SUPER_COOKIE = "super_admin_session";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

const ADMIN_OTP_KEY = "adminPasswordOtp";
const ADMIN_HASH_KEY = "adminPasswordHash";
const SUPER_OTP_KEY = "superAdminPasswordOtp";
const SUPER_HASH_KEY = "superAdminPasswordHash";

export function adminEmail() {
  return process.env.ADMIN_EMAIL?.trim() || "samrudhakokanagro@gmail.com";
}

export function superAdminEmail() {
  return process.env.SUPER_ADMIN_EMAIL?.trim() || "varadchaudhari51@gmail.com";
}

function secret() {
  const s = process.env.ADMIN_SECRET || process.env.ADMIN_PASSWORD || process.env.AUTH_SECRET;
  if (!s) throw new Error("ADMIN_PASSWORD is not set");
  return s;
}

function sign(value: string) {
  return createHmac("sha256", secret()).update(value).digest("hex");
}

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

type StoredOtp = { otpHash: string; expiresAt: number; attempts: number };

async function requestOtpForRole(opts: {
  otpKey: string;
  email: string;
  roleLabel: string;
}): Promise<{ ok: true; email: string } | { ok: false; error: string }> {
  if (!smtpEnabled()) {
    return { ok: false, error: "SMTP gateway is not configured in .env.local." };
  }

  const otp = String(randomInt(100000, 1000000));
  const payload: StoredOtp = {
    otpHash: sign(`otp:${opts.otpKey}:${otp}`),
    expiresAt: Date.now() + 10 * 60_000,
    attempts: 0,
  };

  const db = await getDb();
  await db.settings.updateOne(
    { key: opts.otpKey },
    { $set: { key: opts.otpKey, value: JSON.stringify(payload) } },
    { upsert: true },
  );

  const sent = await sendMail({
    to: opts.email,
    subject: `Samruddh Kokan Agro — ${opts.roleLabel} Password Reset OTP`,
    text: `Your OTP to reset the ${opts.roleLabel} password is: ${otp}\n\nThis OTP is valid for 10 minutes. If you did not request this, please ignore this email.`,
  });

  if (!sent.ok) {
    return { ok: false, error: sent.error || "Failed to send OTP email" };
  }

  return { ok: true, email: opts.email };
}

async function verifyOtpAndResetForRole(opts: {
  otpKey: string;
  hashKey: string;
  otp: string;
  newPassword: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!/^\d{6}$/.test(opts.otp)) {
    return { ok: false, error: "Please enter a valid 6-digit OTP" };
  }
  if (opts.newPassword.length < 6 || opts.newPassword.length > 100) {
    return { ok: false, error: "Password must be 6 to 100 characters" };
  }

  const db = await getDb();
  const row = await db.settings.findOne({ key: opts.otpKey });
  if (!row?.value) {
    return { ok: false, error: "No active OTP request found. Please request a new OTP." };
  }

  let stored: StoredOtp;
  try {
    stored = JSON.parse(row.value) as StoredOtp;
  } catch {
    return { ok: false, error: "Invalid OTP state. Please request a new OTP." };
  }

  if (stored.expiresAt < Date.now()) {
    await db.settings.deleteOne({ key: opts.otpKey });
    return { ok: false, error: "OTP has expired. Please request a new OTP." };
  }

  if (stored.attempts >= 5) {
    await db.settings.deleteOne({ key: opts.otpKey });
    return { ok: false, error: "Too many failed attempts. Please request a new OTP." };
  }

  if (!safeEqual(sign(`otp:${opts.otpKey}:${opts.otp}`), stored.otpHash)) {
    stored.attempts += 1;
    await db.settings.updateOne(
      { key: opts.otpKey },
      { $set: { key: opts.otpKey, value: JSON.stringify(stored) } },
    );
    return { ok: false, error: "Incorrect OTP" };
  }

  const hash = await bcrypt.hash(opts.newPassword, 10);
  await db.settings.updateOne(
    { key: opts.hashKey },
    { $set: { key: opts.hashKey, value: hash } },
    { upsert: true },
  );
  await db.settings.deleteOne({ key: opts.otpKey });
  return { ok: true };
}

// ---------------------------------------------------------------- Admin

export async function checkPassword(input: string): Promise<boolean> {
  if (!input) return false;
  try {
    const db = await getDb();
    const row = await db.settings.findOne({ key: ADMIN_HASH_KEY });
    if (row?.value) return bcrypt.compare(input, row.value);
  } catch {
    // Fallback to env password
  }
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) return false;
  return safeEqual(sign(input), sign(pw));
}

export async function requestAdminOtp() {
  return requestOtpForRole({ otpKey: ADMIN_OTP_KEY, email: adminEmail(), roleLabel: "Admin" });
}

export async function verifyAdminOtpAndReset(otp: string, newPassword: string) {
  return verifyOtpAndResetForRole({ otpKey: ADMIN_OTP_KEY, hashKey: ADMIN_HASH_KEY, otp, newPassword });
}

export async function createSession() {
  const exp = String(Date.now() + MAX_AGE * 1000);
  (await cookies()).set(COOKIE, `${exp}.${sign(exp)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export async function isAdmin() {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw || !(process.env.ADMIN_SECRET || process.env.ADMIN_PASSWORD || process.env.AUTH_SECRET)) return false;
  const [exp, sig] = raw.split(".");
  if (!exp || !sig || !safeEqual(sig, sign(exp))) return false;
  return Number(exp) > Date.now();
}

export async function requireAdmin() {
  if (!(await isAdmin())) redirect("/admin/login");
}

// ---------------------------------------------------------------- Super Admin

export async function checkSuperAdminPassword(input: string): Promise<boolean> {
  if (!input) return false;
  try {
    const db = await getDb();
    const row = await db.settings.findOne({ key: SUPER_HASH_KEY });
    if (row?.value) return bcrypt.compare(input, row.value);
  } catch {
    // Fallback to env password
  }
  const pw = process.env.SUPER_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD;
  if (!pw) return false;
  return safeEqual(sign(`super:${input}`), sign(`super:${pw}`));
}

export async function requestSuperAdminOtp() {
  return requestOtpForRole({ otpKey: SUPER_OTP_KEY, email: superAdminEmail(), roleLabel: "Super Admin" });
}

export async function verifySuperAdminOtpAndReset(otp: string, newPassword: string) {
  return verifyOtpAndResetForRole({ otpKey: SUPER_OTP_KEY, hashKey: SUPER_HASH_KEY, otp, newPassword });
}

export async function createSuperAdminSession() {
  const exp = String(Date.now() + MAX_AGE * 1000);
  (await cookies()).set(SUPER_COOKIE, `${exp}.${sign(`super:${exp}`)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySuperAdminSession() {
  (await cookies()).delete(SUPER_COOKIE);
}

export async function isSuperAdmin() {
  const raw = (await cookies()).get(SUPER_COOKIE)?.value;
  if (!raw || !(process.env.SUPER_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || process.env.AUTH_SECRET)) {
    return false;
  }
  const [exp, sig] = raw.split(".");
  if (!exp || !sig || !safeEqual(sig, sign(`super:${exp}`))) return false;
  return Number(exp) > Date.now();
}

export async function requireSuperAdmin() {
  if (!(await isSuperAdmin())) redirect("/super-admin/login");
}
