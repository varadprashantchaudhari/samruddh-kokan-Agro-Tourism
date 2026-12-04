import "server-only";
import { v2 as cloudinary } from "cloudinary";
import { getDb } from "./db";
import { auxiremMediaEnabled, auxiremMediaUsage, cloudinaryEnabled } from "./storage";
import { razorpayEnabled } from "./razorpay";
import { ownerEmail, smtpEnabled } from "./mailer";
import { adminEmail } from "./auth";

export type ModelStat = {
  model: string;
  collection: string;
  documents: number;
  sizeBytes: number | null;
};

export type MongoLiveStatus = {
  connected: boolean;
  error?: string;
  latencyMs?: number;
  dbName?: string;
  collectionsCount?: number;
  totalDocuments?: number;
  dataSizeBytes?: number;
  storageSizeBytes?: number;
  indexSizeBytes?: number;
  fsUsedBytes?: number;
  fsTotalBytes?: number;
  quotaBytes: number;
  models: ModelStat[];
};

export type CloudinaryLiveStatus = {
  configured: boolean;
  connected: boolean;
  error?: string;
  cloudName?: string;
  plan?: string;
  storageUsedBytes?: number;
  storageLimitBytes?: number;
  bandwidthUsedBytes?: number;
  bandwidthLimitBytes?: number;
  creditsUsed?: number;
  creditsLimit?: number;
  creditsUsedPercent?: number;
  resourcesCount?: number;
  transformationsUsed?: number;
  lastUpdated?: string;
};

const MODEL_DEFS = [
  { model: "Customer", collection: "customers" },
  { model: "Room", collection: "rooms" },
  { model: "RoomPhoto", collection: "room_photos" },
  { model: "Booking", collection: "bookings" },
  { model: "Event", collection: "events" },
  { model: "GalleryImage", collection: "gallery" },
  { model: "Setting", collection: "settings" },
  { model: "Counter", collection: "counters" },
] as const;

async function getMongoStatus(): Promise<MongoLiveStatus> {
  const quotaMb = Number(process.env.MONGODB_QUOTA_MB || 512); // default 512 MB (Atlas M0 free tier)
  const quotaBytes = (Number.isFinite(quotaMb) && quotaMb > 0 ? quotaMb : 512) * 1024 * 1024;
  const start = Date.now();
  try {
    const handle = await getDb();
    await handle.db.command({ ping: 1 });
    const latencyMs = Date.now() - start;
    const stats = await handle.db.stats();

    const models: ModelStat[] = await Promise.all(
      MODEL_DEFS.map(async ({ model, collection }) => {
        const col = handle.db.collection(collection);
        const documents = await col.countDocuments();
        let sizeBytes: number | null = null;
        try {
          const agg = await col.aggregate([{ $collStats: { storageStats: {} } }]).toArray();
          const ss = agg[0]?.storageStats as { size?: number } | undefined;
          if (typeof ss?.size === "number") sizeBytes = ss.size;
        } catch {
          // ignore if collStats isn't supported
        }
        return { model, collection, documents, sizeBytes };
      }),
    );

    return {
      connected: true,
      latencyMs,
      dbName: handle.db.databaseName,
      collectionsCount: Number(stats.collections ?? models.length),
      totalDocuments: Number(stats.objects ?? models.reduce((s, m) => s + m.documents, 0)),
      dataSizeBytes: Number(stats.dataSize ?? 0),
      storageSizeBytes: Number(stats.storageSize ?? 0),
      indexSizeBytes: Number(stats.indexSize ?? 0),
      fsUsedBytes: typeof stats.fsUsedSize === "number" ? stats.fsUsedSize : undefined,
      fsTotalBytes: typeof stats.fsTotalSize === "number" ? stats.fsTotalSize : undefined,
      quotaBytes,
      models,
    };
  } catch (e) {
    return {
      connected: false,
      error: e instanceof Error ? e.message : "Failed to connect to MongoDB",
      quotaBytes,
      models: MODEL_DEFS.map((m) => ({ ...m, documents: 0, sizeBytes: null })),
    };
  }
}

/** Linked Auxirem bucket, reported in the same shape as the Cloudinary card. */
async function getAuxiremMediaStatus(): Promise<CloudinaryLiveStatus> {
  try {
    const u = await auxiremMediaUsage();
    return {
      configured: true,
      connected: true,
      cloudName: `Auxirem bucket ${u.bucket}`,
      plan: "Auxirem Media",
      storageUsedBytes: u.usedBytes,
      storageLimitBytes: u.quotaBytes,
      resourcesCount: u.nextCursor ? undefined : u.items.length,
    };
  } catch (e) {
    return {
      configured: true,
      connected: false,
      cloudName: "Auxirem media",
      error: e instanceof Error ? e.message : "Failed to reach Auxirem media storage",
    };
  }
}

async function getCloudinaryStatus(): Promise<CloudinaryLiveStatus> {
  if (auxiremMediaEnabled()) return getAuxiremMediaStatus();
  if (!cloudinaryEnabled()) {
    return {
      configured: false,
      connected: false,
      error: "No image storage: link an Auxirem storage bucket (MEDIA_URL / MEDIA_API_KEY) or set CLOUDINARY_* in .env.local",
    };
  }

  try {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
    const usage = (await cloudinary.api.usage()) as {
      plan?: string;
      last_updated?: string;
      transformations?: { usage?: number };
      objects?: { usage?: number };
      resources?: number;
      bandwidth?: { usage?: number; limit?: number };
      storage?: { usage?: number; limit?: number };
      credits?: { usage?: number; limit?: number; used_percent?: number };
    };

    return {
      configured: true,
      connected: true,
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
      plan: usage.plan,
      storageUsedBytes: usage.storage?.usage ?? 0,
      storageLimitBytes: usage.storage?.limit,
      bandwidthUsedBytes: usage.bandwidth?.usage ?? 0,
      bandwidthLimitBytes: usage.bandwidth?.limit,
      creditsUsed: usage.credits?.usage,
      creditsLimit: usage.credits?.limit,
      creditsUsedPercent: usage.credits?.used_percent,
      resourcesCount: usage.resources ?? usage.objects?.usage,
      transformationsUsed: usage.transformations?.usage,
      lastUpdated: usage.last_updated,
    };
  } catch (e) {
    return {
      configured: true,
      connected: false,
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
      error: e instanceof Error ? e.message : "Failed to fetch Cloudinary usage",
    };
  }
}

export async function getSystemStatus() {
  const [mongo, cloud] = await Promise.all([getMongoStatus(), getCloudinaryStatus()]);
  return {
    checkedAt: new Date(),
    mongo,
    cloudinary: cloud,
    gateways: {
      razorpay: razorpayEnabled(),
      smtp: smtpEnabled(),
      ownerEmail: ownerEmail(),
      adminEmail: adminEmail(),
    },
  };
}
