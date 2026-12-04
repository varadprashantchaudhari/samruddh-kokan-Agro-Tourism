import "server-only";
import { v2 as cloudinary } from "cloudinary";
import sharp from "sharp";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";

const TARGET_BYTES = 1024 * 1024; // 1 MB
const MAX_INPUT_BYTES = 15 * 1024 * 1024; // 15 MB raw upload limit before compression

/**
 * Auxirem media storage: linking a bucket to this app on Auxirem Cloud injects
 * MEDIA_URL (https://media.<domain>/<bucket>) and MEDIA_API_KEY. The bucket has a
 * hard size limit: an upload that does not fit is rejected with HTTP 413.
 */
export function auxiremMediaEnabled() {
  return Boolean(process.env.MEDIA_URL && process.env.MEDIA_API_KEY);
}

const mediaBase = () => process.env.MEDIA_URL!.replace(/\/+$/, "");
const mediaAuth = () => ({ authorization: `Bearer ${process.env.MEDIA_API_KEY}` });

async function uploadToAuxirem(buf: Buffer, folder: string): Promise<string> {
  const key = `${folder}/${Date.now()}-${randomBytes(4).toString("hex")}.webp`;
  const res = await fetch(`${mediaBase()}/${key}`, {
    method: "PUT",
    headers: { ...mediaAuth(), "content-type": "image/webp" },
    body: new Uint8Array(buf),
  });
  const data = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
  if (res.status === 413) throw new Error(data?.error ?? "Media storage is full. Delete old images or ask for more space.");
  if (!res.ok || !data?.url) throw new Error(data?.error ?? `Media upload failed (HTTP ${res.status})`);
  return data.url;
}

async function deleteFromAuxirem(url: string) {
  const key = url.slice(mediaBase().length + 1).split("/").map(decodeURIComponent).join("/");
  const res = await fetch(`${mediaBase()}/${key.split("/").map(encodeURIComponent).join("/")}`, { method: "DELETE", headers: mediaAuth() });
  if (!res.ok && res.status !== 404) throw new Error(`Media delete failed (HTTP ${res.status})`);
}

/** Usage of the linked bucket, for the super-admin status page. */
export async function auxiremMediaUsage() {
  const res = await fetch(mediaBase(), { headers: mediaAuth(), cache: "no-store" });
  const data = (await res.json().catch(() => null)) as
    | { bucket: string; usedBytes: number; quotaBytes: number; items: unknown[]; nextCursor: string | null; error?: string }
    | null;
  if (!res.ok || !data) throw new Error(data?.error ?? `Media storage returned HTTP ${res.status}`);
  return data;
}

export function cloudinaryEnabled() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET,
  );
}

function configureCloudinary() {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

/**
 * Auto-compresses an image buffer so the output is guaranteed <= 1 MB (WebP).
 */
async function compressUnder1MB(input: Buffer): Promise<Buffer> {
  const steps = [
    { width: 1920, quality: 82 },
    { width: 1920, quality: 70 },
    { width: 1600, quality: 65 },
    { width: 1280, quality: 58 },
    { width: 1080, quality: 50 },
    { width: 900, quality: 42 },
  ];

  let out = input;
  for (const step of steps) {
    out = await sharp(input)
      .rotate()
      .resize({ width: step.width, withoutEnlargement: true })
      .webp({ quality: step.quality })
      .toBuffer();
    if (out.length <= TARGET_BYTES) return out;
  }
  return out;
}

function uploadToCloudinary(buf: Buffer, folder: string): Promise<string> {
  configureCloudinary();
  const root = process.env.CLOUDINARY_FOLDER?.trim() || "samruddh-kokan-agro";
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `${root}/${folder}`,
        resource_type: "image",
        format: "webp",
      },
      (err, result) => {
        if (err || !result?.secure_url) {
          reject(err ?? new Error("Cloudinary upload failed"));
          return;
        }
        resolve(result.secure_url);
      },
    );
    stream.end(buf);
  });
}

/**
 * Compresses any uploaded image to <= 1 MB and stores it:
 * Auxirem media bucket first, Cloudinary if only that is configured,
 * and public/uploads in local dev when neither is set.
 */
export async function saveImage(file: FormDataEntryValue | null, folder: string): Promise<string | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  if (!file.type.startsWith("image/")) throw new Error("Only image files are allowed");
  if (file.size > MAX_INPUT_BYTES) throw new Error("Each raw image must be under 15 MB");

  const raw = Buffer.from(await file.arrayBuffer());
  const compressed = await compressUnder1MB(raw);

  if (auxiremMediaEnabled()) {
    return uploadToAuxirem(compressed, folder);
  }
  if (cloudinaryEnabled()) {
    return uploadToCloudinary(compressed, folder);
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("Image storage is not configured: link a storage bucket on Auxirem (MEDIA_URL / MEDIA_API_KEY)");
  }

  const name = `${folder}/${Date.now()}-${randomBytes(4).toString("hex")}.webp`;
  const dest = path.join(process.cwd(), "public", "uploads", name);
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, compressed);
  return `/uploads/${name}`;
}

function extractCloudinaryPublicId(url: string): string | null {
  const marker = "/upload/";
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  let rest = url.slice(idx + marker.length);
  rest = rest.replace(/^v\d+\//, ""); // strip optional version prefix e.g. v1700000000/
  const dot = rest.lastIndexOf(".");
  return dot === -1 ? rest : rest.slice(0, dot);
}

export async function deleteImage(url: string | null | undefined) {
  if (!url) return;
  try {
    if (url.startsWith("/uploads/")) {
      await unlink(path.join(process.cwd(), "public", url));
    } else if (auxiremMediaEnabled() && url.startsWith(`${mediaBase()}/`)) {
      await deleteFromAuxirem(url);
    } else if (url.includes("res.cloudinary.com") && cloudinaryEnabled()) {
      const publicId = extractCloudinaryPublicId(url);
      if (publicId) {
        configureCloudinary();
        await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
      }
    }
  } catch {
    // ignore missing files
  }
}
