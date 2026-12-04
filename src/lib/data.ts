import "server-only";
import { getDb, stripIds } from "./db";
import type { Room } from "./db/schema";
import { todayIST } from "./availability";

export async function getUpcomingEvents(limit?: number) {
  const db = await getDb();
  const today = todayIST();
  const q = db.events
    .find({
      published: true,
      $or: [{ endDate: { $gte: today } }, { endDate: null, startDate: { $gte: today } }],
    })
    .sort({ startDate: 1 });
  const rows = await (limit ? q.limit(limit) : q).toArray();
  return stripIds(rows);
}

export async function getGallery(limit?: number) {
  const db = await getDb();
  const q = db.gallery.find().sort({ createdAt: -1 });
  const rows = await (limit ? q.limit(limit) : q).toArray();
  return stripIds(rows);
}

export type RoomWithPhotos = Room & { photos: string[] };

export async function getRooms(opts: { includeInactive?: boolean } = {}): Promise<RoomWithPhotos[]> {
  const db = await getDb();
  const rooms = stripIds(
    await db.rooms
      .find(opts.includeInactive ? {} : { active: true })
      .sort({ sortOrder: 1, id: 1 })
      .toArray(),
  );
  if (!rooms.length) return [];
  const photos = stripIds(
    await db.roomPhotos
      .find({ roomId: { $in: rooms.map((r) => r.id) } })
      .sort({ id: 1 })
      .toArray(),
  );
  return rooms.map((r) => ({ ...r, photos: photos.filter((p) => p.roomId === r.id).map((p) => p.url) }));
}

export async function getRoom(id: number, includeInactive = false) {
  if (!Number.isInteger(id)) return null;
  const db = await getDb();
  const room = await db.rooms.findOne(includeInactive ? { id } : { id, active: true });
  if (!room) return null;
  const photos = stripIds(await db.roomPhotos.find({ roomId: id }).sort({ id: 1 }).toArray());
  return { ...stripIds([room])[0], photoRows: photos, photos: photos.map((p) => p.url) };
}

export async function getSettings() {
  const db = await getDb();
  const rows = await db.settings.find().toArray();
  const m = Object.fromEntries(rows.map((r) => [r.key, r.value])) as Record<string, string | undefined>;
  return {
    ownerPhoto: m.ownerPhoto,
    heroPhoto: m.heroPhoto,
    ownerNameEn: m.ownerNameEn ?? "C. K. Karanje",
    ownerNameMr: m.ownerNameMr ?? "सी. के. करंजे",
    ownerBioEn: m.ownerBioEn ?? "",
    ownerBioMr: m.ownerBioMr ?? "",
  };
}

export async function getCustomerBookings(customerId: number) {
  const db = await getDb();
  const bookings = stripIds(await db.bookings.find({ customerId }).sort({ createdAt: -1 }).toArray());
  const roomIds = [...new Set(bookings.map((b) => b.roomId).filter((id): id is number => id !== null))];
  const rooms = roomIds.length ? await db.rooms.find({ id: { $in: roomIds } }).toArray() : [];
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  return bookings.map((booking) => {
    const r = booking.roomId !== null ? roomMap.get(booking.roomId) : undefined;
    return {
      booking,
      roomNameEn: r?.nameEn ?? null,
      roomNameMr: r?.nameMr ?? null,
    };
  });
}

// ---- Admin-only reads (callers must check auth first) ----

export async function getAllEvents() {
  const db = await getDb();
  return stripIds(await db.events.find().sort({ startDate: -1 }).toArray());
}

export async function getBookings() {
  const db = await getDb();
  const bookings = stripIds(await db.bookings.find().sort({ createdAt: -1 }).limit(500).toArray());
  const roomIds = [...new Set(bookings.map((b) => b.roomId).filter((id): id is number => id !== null))];
  const eventIds = [...new Set(bookings.map((b) => b.eventId).filter((id): id is number => id !== null))];
  const [rooms, events] = await Promise.all([
    roomIds.length ? db.rooms.find({ id: { $in: roomIds } }).toArray() : [],
    eventIds.length ? db.events.find({ id: { $in: eventIds } }).toArray() : [],
  ]);
  const roomMap = new Map(rooms.map((r) => [r.id, r.nameEn]));
  const eventMap = new Map(events.map((e) => [e.id, e.titleEn]));
  return bookings.map((booking) => ({
    booking,
    roomName: booking.roomId !== null ? (roomMap.get(booking.roomId) ?? null) : null,
    eventName: booking.eventId !== null ? (eventMap.get(booking.eventId) ?? null) : null,
  }));
}

export async function getCustomers() {
  const db = await getDb();
  const rows = await db.customers
    .find({}, { projection: { _id: 0, id: 1, name: 1, phone: 1, email: 1, createdAt: 1 } })
    .sort({ createdAt: -1 })
    .toArray();
  return rows;
}

export async function getRevenueReport(monthFilter?: string) {
  const db = await getDb();
  const [allBookings, rooms] = await Promise.all([
    db.bookings.find().sort({ createdAt: -1 }).toArray(),
    db.rooms.find().toArray(),
  ]);
  const roomMap = new Map(rooms.map((r) => [r.id, r.nameEn]));
  const now = new Date();

  const availableMonths = Array.from(
    new Set(allBookings.map((b) => b.checkIn.slice(0, 7)).filter((m) => /^\d{4}-\d{2}$/.test(m))),
  ).sort((a, b) => b.localeCompare(a));

  const bookings = monthFilter ? allBookings.filter((b) => b.checkIn.startsWith(monthFilter)) : allBookings;

  let confirmedRevenuePaise = 0;
  let onlinePaidPaise = 0;
  let walkInConfirmedPaise = 0;
  let pendingRevenuePaise = 0;

  const counts = {
    total: bookings.length,
    confirmed: 0,
    requested: 0,
    pendingPayment: 0,
    enquiries: 0,
    cancelledOrExpired: 0,
  };

  const monthMap = new Map<string, { month: string; bookings: number; onlinePaise: number; totalPaise: number }>();
  const roomRevenueMap = new Map<
    string,
    { roomName: string; bookings: number; units: number; totalPaise: number }
  >();

  for (const b of bookings) {
    const isExpiredHold = b.status === "pending_payment" && (!b.holdExpiresAt || b.holdExpiresAt < now);
    const effectiveStatus = isExpiredHold ? "expired" : b.status;

    if (effectiveStatus === "confirmed") {
      counts.confirmed += 1;
      confirmedRevenuePaise += b.amount;
      if (b.paidAt) onlinePaidPaise += b.amount;
      else walkInConfirmedPaise += b.amount;

      const m = b.checkIn.slice(0, 7);
      const mEntry = monthMap.get(m) ?? { month: m, bookings: 0, onlinePaise: 0, totalPaise: 0 };
      mEntry.bookings += 1;
      mEntry.totalPaise += b.amount;
      if (b.paidAt) mEntry.onlinePaise += b.amount;
      monthMap.set(m, mEntry);

      const roomName = b.roomId !== null ? (roomMap.get(b.roomId) ?? `Room #${b.roomId}`) : "Other / Event";
      const rEntry = roomRevenueMap.get(roomName) ?? { roomName, bookings: 0, units: 0, totalPaise: 0 };
      rEntry.bookings += 1;
      rEntry.units += b.units;
      rEntry.totalPaise += b.amount;
      roomRevenueMap.set(roomName, rEntry);
    } else if (effectiveStatus === "requested") {
      counts.requested += 1;
      pendingRevenuePaise += b.amount;
    } else if (effectiveStatus === "pending_payment") {
      counts.pendingPayment += 1;
      pendingRevenuePaise += b.amount;
    } else if (effectiveStatus === "new") {
      counts.enquiries += 1;
    } else {
      counts.cancelledOrExpired += 1;
    }
  }

  const monthly = Array.from(monthMap.values()).sort((a, b) => b.month.localeCompare(a.month));
  const byRoom = Array.from(roomRevenueMap.values()).sort((a, b) => b.totalPaise - a.totalPaise);
  const recentConfirmed = stripIds(bookings.filter((b) => b.status === "confirmed").slice(0, 50)).map((b) => ({
    ...b,
    roomName: b.roomId !== null ? (roomMap.get(b.roomId) ?? "Room") : "—",
  }));

  return {
    availableMonths,
    confirmedRevenuePaise,
    onlinePaidPaise,
    walkInConfirmedPaise,
    pendingRevenuePaise,
    counts,
    monthly,
    byRoom,
    recentConfirmed,
  };
}
