import "server-only";
import type { ClientSession, Filter } from "mongodb";
import { getDb, getNextId, type MongoHandle } from "./db";
import type { Booking } from "./db/schema";

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Today in India (YYYY-MM-DD). */
export function todayIST() {
  return new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
}

export function addDays(d: string, n: number) {
  const t = new Date(d + "T00:00:00Z");
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

export function nightsBetween(checkIn: string, checkOut: string) {
  return Math.round((Date.parse(checkOut + "T00:00:00Z") - Date.parse(checkIn + "T00:00:00Z")) / 86_400_000);
}

/** Bookings that currently occupy inventory. */
function occupyingFilter(): Filter<Booking> {
  const now = new Date();
  return {
    $or: [
      { status: { $in: ["confirmed", "requested"] } },
      { status: "pending_payment", holdExpiresAt: { $gt: now } },
    ],
  };
}

/** Max units already taken on any single night in [checkIn, checkOut). */
export async function unitsTaken(
  db: MongoHandle,
  roomId: number,
  checkIn: string,
  checkOut: string,
  session?: ClientSession,
) {
  const rows = await db.bookings
    .find(
      {
        roomId,
        checkIn: { $lt: checkOut },
        checkOut: { $gt: checkIn },
        ...occupyingFilter(),
      },
      { projection: { checkIn: 1, checkOut: 1, units: 1 }, session },
    )
    .toArray();

  let max = 0;
  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) {
    let n = 0;
    for (const r of rows) if (r.checkIn <= d && r.checkOut > d) n += r.units;
    max = Math.max(max, n);
  }
  return max;
}

/** Rooms left for each active room type for the given stay. */
export async function availabilityForRange(checkIn: string, checkOut: string) {
  const db = await getDb();
  const rooms = await db.rooms.find({ active: true }).toArray();
  const out = new Map<number, number>();
  await Promise.all(
    rooms.map(async (r) => out.set(r.id, Math.max(0, r.quantity - (await unitsTaken(db, r.id, checkIn, checkOut))))),
  );
  return out;
}

/** Per-night free units for a room over `days` days from today. */
export async function roomCalendar(roomId: number, quantity: number, days = 62) {
  const db = await getDb();
  const start = todayIST();
  const end = addDays(start, days);
  const rows = await db.bookings
    .find(
      {
        roomId,
        checkIn: { $lt: end },
        checkOut: { $gt: start },
        ...occupyingFilter(),
      },
      { projection: { checkIn: 1, checkOut: 1, units: 1 } },
    )
    .toArray();
  const cal: { date: string; free: number }[] = [];
  for (let d = start; d < end; d = addDays(d, 1)) {
    let taken = 0;
    for (const r of rows) if (r.checkIn <= d && r.checkOut > d) taken += r.units;
    cal.push({ date: d, free: Math.max(0, quantity - taken) });
  }
  return cal;
}

export type HoldInput = {
  roomId: number;
  checkIn: string;
  checkOut: string;
  units: number;
  adults: number;
  children: number;
  name: string;
  phone: string;
  email: string | null;
  customerId: number | null;
  message: string | null;
  status: "pending_payment" | "requested" | "confirmed";
  source: "online" | "admin";
  holdMinutes?: number;
};

export type HoldResult =
  | { ok: true; bookingId: number; amount: number; roomName: string }
  | { ok: false; reason: "room" | "capacity" | "full" };

const roomLocks = new Map<number, Promise<unknown>>();

function withRoomLock<T>(roomId: number, fn: () => Promise<T>): Promise<T> {
  const prev = roomLocks.get(roomId) ?? Promise.resolve();
  const next = prev.then(fn, fn);
  roomLocks.set(
    roomId,
    next.finally(() => {
      if (roomLocks.get(roomId) === next) roomLocks.delete(roomId);
    }),
  );
  return next;
}

async function performHold(db: MongoHandle, input: HoldInput, session?: ClientSession): Promise<HoldResult> {
  const room = await db.rooms.findOne({ id: input.roomId, active: true }, { session });
  if (!room) return { ok: false, reason: "room" } as const;
  const maxExtra = room.maxExtraGuests ?? 0;
  const extraPrice = room.extraGuestPrice ?? 0;
  const totalGuests = input.adults + input.children;
  const baseCapacity = room.maxGuests * input.units;
  const maxCapacity = (room.maxGuests + maxExtra) * input.units;
  if (totalGuests > maxCapacity) {
    return { ok: false, reason: "capacity" } as const;
  }
  const taken = await unitsTaken(db, room.id, input.checkIn, input.checkOut, session);
  if (taken + input.units > room.quantity) return { ok: false, reason: "full" } as const;

  const extraGuests = Math.max(0, totalGuests - baseCapacity);
  const nights = nightsBetween(input.checkIn, input.checkOut);
  const amount = (room.pricePerNight * input.units + extraGuests * extraPrice) * nights * 100; // paise
  const id = await getNextId(db, "bookings", session);

  await db.bookings.insertOne(
    {
      id,
      kind: "room",
      roomId: room.id,
      eventId: null,
      customerId: input.customerId,
      name: input.name,
      phone: input.phone,
      email: input.email,
      checkIn: input.checkIn,
      checkOut: input.checkOut,
      units: input.units,
      adults: input.adults,
      children: input.children,
      amount,
      message: input.message,
      status: input.status,
      source: input.source,
      holdExpiresAt:
        input.status === "pending_payment" ? new Date(Date.now() + (input.holdMinutes ?? 15) * 60_000) : null,
      razorpayOrderId: null,
      razorpayPaymentId: null,
      paidAt: input.status === "confirmed" && input.source === "admin" ? null : null,
      createdAt: new Date(),
    },
    { session },
  );

  return { ok: true, bookingId: id, amount, roomName: room.nameEn } as const;
}

/**
 * Atomically checks vacancy and inserts the booking.
 * Uses a MongoDB transaction when connected to a replica set (Atlas),
 * and an in-process per-room lock on standalone local mongod.
 */
export async function holdRoom(input: HoldInput): Promise<HoldResult> {
  const db = await getDb();
  if (db.supportsTransactions) {
    const session = db.client.startSession();
    try {
      let result: HoldResult = { ok: false, reason: "room" };
      await session.withTransaction(async () => {
        result = await performHold(db, input, session);
      });
      return result;
    } finally {
      await session.endSession();
    }
  }
  return withRoomLock(input.roomId, () => performHold(db, input));
}
