import "server-only";
import { MongoClient, type ClientSession, type Collection, type Db } from "mongodb";
import type { Booking, Customer, Event, GalleryImage, Room, RoomPhoto, Setting } from "./schema";

export type MongoHandle = {
  client: MongoClient;
  db: Db;
  supportsTransactions: boolean;
  customers: Collection<Customer>;
  rooms: Collection<Room>;
  roomPhotos: Collection<RoomPhoto>;
  bookings: Collection<Booking>;
  events: Collection<Event>;
  gallery: Collection<GalleryImage>;
  settings: Collection<Setting>;
  counters: Collection<{ _id: string; seq: number }>;
};

const g = globalThis as unknown as { __skMongo?: Promise<MongoHandle> };

/**
 * Production: MongoDB via MONGODB_URI (Atlas / replica set).
 * Local dev without MONGODB_URI: local mongod at mongodb://127.0.0.1:27017/samruddh_kokan_agro.
 */
export function getDb(): Promise<MongoHandle> {
  g.__skMongo ??= init().catch((e) => {
    g.__skMongo = undefined;
    throw e;
  });
  return g.__skMongo;
}

async function init(): Promise<MongoHandle> {
  const uri =
    process.env.MONGODB_URI ||
    (process.env.NODE_ENV === "production" ? "" : "mongodb://127.0.0.1:27017/samruddh_kokan_agro");

  if (!uri) {
    throw new Error("MONGODB_URI is not set");
  }

  const client = new MongoClient(uri);
  await client.connect();

  const dbName = process.env.MONGODB_DB || undefined;
  const db = client.db(dbName);

  let supportsTransactions = false;
  try {
    const hello = await db.admin().command({ hello: 1 });
    supportsTransactions = Boolean(hello.setName || hello.msg === "isdbgrid");
  } catch {
    supportsTransactions = false;
  }

  const customers = db.collection<Customer>("customers");
  const rooms = db.collection<Room>("rooms");
  const roomPhotos = db.collection<RoomPhoto>("room_photos");
  const bookings = db.collection<Booking>("bookings");
  const events = db.collection<Event>("events");
  const gallery = db.collection<GalleryImage>("gallery");
  const settings = db.collection<Setting>("settings");
  const counters = db.collection<{ _id: string; seq: number }>("counters");

  await Promise.all([
    customers.createIndex({ id: 1 }, { unique: true }),
    customers.createIndex({ phone: 1 }, { unique: true }),
    rooms.createIndex({ id: 1 }, { unique: true }),
    rooms.createIndex({ active: 1, sortOrder: 1, id: 1 }),
    roomPhotos.createIndex({ id: 1 }, { unique: true }),
    roomPhotos.createIndex({ roomId: 1 }),
    bookings.createIndex({ id: 1 }, { unique: true }),
    bookings.createIndex({ roomId: 1, checkIn: 1, checkOut: 1 }),
    bookings.createIndex({ customerId: 1 }),
    bookings.createIndex({ razorpayOrderId: 1 }),
    events.createIndex({ id: 1 }, { unique: true }),
    events.createIndex({ startDate: 1 }),
    gallery.createIndex({ id: 1 }, { unique: true }),
    gallery.createIndex({ createdAt: -1 }),
    settings.createIndex({ key: 1 }, { unique: true }),
  ]);

  return {
    client,
    db,
    supportsTransactions,
    customers,
    rooms,
    roomPhotos,
    bookings,
    events,
    gallery,
    settings,
    counters,
  };
}

export async function getNextId(db: MongoHandle, name: string, session?: ClientSession): Promise<number> {
  const res = await db.counters.findOneAndUpdate(
    { _id: name },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after", session },
  );
  return res!.seq;
}

/** Strip MongoDB's internal `_id` so objects are plain JSON-serializable for Server/Client Components. */
export function stripId<T extends Record<string, unknown>>(doc: T): Omit<T, "_id"> {
  const copy = { ...doc };
  delete (copy as { _id?: unknown })._id;
  return copy;
}

export function stripIds<T extends Record<string, unknown>>(docs: T[]): Omit<T, "_id">[] {
  return docs.map(stripId);
}
