import "server-only";
import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import { site } from "./site";

const g = globalThis as unknown as { __skMailer?: Transporter };

export function smtpEnabled() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

export function ownerEmail() {
  return process.env.OWNER_EMAIL?.trim() || null;
}

function getTransporter(): Transporter {
  if (!g.__skMailer) {
    const port = Number(process.env.SMTP_PORT || 587);
    const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465;
    g.__skMailer = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return g.__skMailer;
}

export async function sendMail(opts: {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
}): Promise<{ ok: true; messageId: string } | { ok: false; skipped?: boolean; error?: string }> {
  if (!smtpEnabled()) {
    return { ok: false, skipped: true };
  }
  try {
    const rawFrom = process.env.SMTP_FROM?.trim();
    const from = rawFrom
      ? rawFrom.includes("<")
        ? rawFrom
        : `"${site.nameEn}" <${rawFrom}>`
      : `"${site.nameEn}" <${process.env.SMTP_USER}>`;
    const info = await getTransporter().sendMail({
      from,
      to: opts.to,
      subject: opts.subject,
      text: opts.text,
      html: opts.html,
      replyTo: opts.replyTo,
    });
    return { ok: true, messageId: info.messageId };
  } catch (e) {
    console.error("[smtp]", e);
    return { ok: false, error: e instanceof Error ? e.message : "SMTP send failed" };
  }
}

export async function sendBookingEmails(input: {
  bookingId: number;
  status: string;
  roomName: string;
  name: string;
  phone: string;
  email: string | null;
  checkIn: string;
  checkOut: string;
  units: number;
  adults: number;
  children: number;
  amountPaise: number;
  paymentId?: string | null;
}) {
  if (!smtpEnabled()) return;
  const amountInr = `₹${Math.round(input.amountPaise / 100).toLocaleString("en-IN")}`;

  const statusLabel =
    input.status === "confirmed"
      ? "Confirmed"
      : input.status === "cancelled"
        ? "Cancelled"
        : input.status === "requested"
          ? "Request Received"
          : input.status;

  const statusMessage =
    input.status === "confirmed"
      ? `Great news! Your booking at ${site.nameEn} is CONFIRMED.`
      : input.status === "cancelled"
        ? `Your booking #${input.bookingId} at ${site.nameEn} has been CANCELLED.`
        : `We have received your booking request at ${site.nameEn}. Our team will review and confirm it shortly.`;

  const detailsText = [
    `Booking ID: #${input.bookingId}`,
    `Status: ${statusLabel}`,
    `Room: ${input.roomName} (${input.units} unit${input.units > 1 ? "s" : ""})`,
    `Check-in: ${input.checkIn}`,
    `Check-out: ${input.checkOut}`,
    `Guests: ${input.adults} adults, ${input.children} children`,
    `Total Amount: ${amountInr}`,
    input.paymentId ? `Payment ID: ${input.paymentId}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const contactLine = `For any convenience or assistance, please contact ${site.phoneDisplay} (Call / WhatsApp).`;

  const tasks: Promise<unknown>[] = [];

  if (input.email) {
    tasks.push(
      sendMail({
        to: input.email,
        subject: `${site.nameEn} — Booking #${input.bookingId} ${statusLabel}`,
        text: `Namaskar ${input.name},\n\n${statusMessage}\n\n${detailsText}\n\n${contactLine}\n\nWarm regards,\n${site.nameEn}`,
      }),
    );
  }

  const owner = ownerEmail();
  if (owner) {
    tasks.push(
      sendMail({
        to: owner,
        subject: `[${statusLabel}] Booking #${input.bookingId} — ${input.name}`,
        text: `Guest: ${input.name}\nPhone: ${input.phone}\nEmail: ${input.email ?? "-"}\n\n${detailsText}`,
        replyTo: input.email ?? undefined,
      }),
    );
  }

  await Promise.allSettled(tasks);
}

export async function sendEnquiryEmails(input: {
  kind: string;
  name: string;
  phone: string;
  email: string | null;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  message: string | null;
  eventTitle?: string;
}) {
  if (!smtpEnabled()) return;
  const summary = [
    `Type: ${input.kind}${input.eventTitle ? ` (${input.eventTitle})` : ""}`,
    `Dates: ${input.checkIn}${input.checkOut !== input.checkIn ? ` to ${input.checkOut}` : ""}`,
    `Guests: ${input.adults} adults, ${input.children} children`,
    input.message ? `Message: ${input.message}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const contactLine = `For any convenience or assistance, please contact ${site.phoneDisplay} (Call / WhatsApp).`;

  const tasks: Promise<unknown>[] = [];
  const owner = ownerEmail();
  if (owner) {
    tasks.push(
      sendMail({
        to: owner,
        subject: `New Enquiry (${input.kind}) — ${input.name}`,
        text: `Name: ${input.name}\nPhone: ${input.phone}\nEmail: ${input.email ?? "-"}\n\n${summary}`,
        replyTo: input.email ?? undefined,
      }),
    );
  }

  if (input.email) {
    tasks.push(
      sendMail({
        to: input.email,
        subject: `${site.nameEn} — We received your enquiry`,
        text: `Namaskar ${input.name},\n\nWe have received your enquiry and will get back to you shortly.\n\n${summary}\n\n${contactLine}\n\nWarm regards,\n${site.nameEn}`,
      }),
    );
  }

  await Promise.allSettled(tasks);
}
