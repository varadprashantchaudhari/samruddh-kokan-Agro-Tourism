import { isAdmin } from "@/lib/auth";
import { ownerEmail, sendMail, smtpEnabled } from "@/lib/mailer";
import { razorpayEnabled } from "@/lib/razorpay";

/** GET /api/smtp/test — Admin-only status check for SMTP & Razorpay gateways. */
export async function GET() {
  if (!(await isAdmin())) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  return Response.json({
    ok: true,
    smtpEnabled: smtpEnabled(),
    razorpayEnabled: razorpayEnabled(),
    ownerEmail: ownerEmail(),
  });
}

/** POST /api/smtp/test — Admin-only endpoint to send a test email via configured SMTP. */
export async function POST(req: Request) {
  if (!(await isAdmin())) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  if (!smtpEnabled()) {
    return Response.json({ ok: false, error: "SMTP is not configured in environment variables" }, { status: 503 });
  }

  const body = (await req.json().catch(() => ({}))) as { to?: string };
  const to = body.to?.trim() || ownerEmail() || process.env.SMTP_USER!;
  const res = await sendMail({
    to,
    subject: "Samruddh Kokan Agro — SMTP Test Email",
    text: "Your SMTP email gateway is configured and working properly.",
  });

  if (!res.ok) {
    return Response.json({ ok: false, error: res.error ?? "Failed to send email" }, { status: 502 });
  }
  return Response.json({ ok: true, messageId: res.messageId, to });
}
